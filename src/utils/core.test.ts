import { describe, expect, it } from 'vitest';
import { PDFDocument, degrees } from 'pdf-lib';
import { DEFAULT_SETTINGS, formatControlNo } from '../db/database';
import { ageFrom, isKK } from './format';
import { buildValues, displayRectToPage, displayToPage, screenToPdf, stampPdf } from './pdfEngine';
import { buildStarter } from './seedTemplates';
import { base64ToBlob, blobToBase64, logsToCsv } from './backup';

describe('format', () => {
  it('computes age and KK range', () => {
    const today = new Date(2026, 11, 11);
    expect(ageFrom('2005-12-11', today)).toBe(21);
    expect(ageFrom('2005-12-12', today)).toBe(20); // birthday tomorrow
    expect(ageFrom('', today)).toBeNull();
    expect(isKK(15)).toBe(true);
    expect(isKK(30)).toBe(true);
    expect(isKK(31)).toBe(false);
    expect(isKK(14)).toBe(false);
  });

  it('pads control numbers', () => {
    expect(formatControlNo(DEFAULT_SETTINGS, 7)).toBe('SK-ST-2026-0007');
  });
});

describe('pdfEngine', () => {
  it('maps a screen click to bottom-left PDF points', () => {
    // click in the exact centre of a half-size Letter page
    expect(screenToPdf(153, 198, 306, 396, 612, 792)).toEqual({ x: 306, y: 398 });
    // top-left corner → top of the page in PDF space
    expect(screenToPdf(0, 0, 306, 396, 612, 792)).toEqual({ x: 0, y: 794 });
  });

  it('stamps a starter template without touching the master', async () => {
    const { bytes, fields } = await buildStarter(
      { title: 'Certificate of Indigency', category: 'Indigency', defaultFee: 0, statement: 'Test statement.' },
      DEFAULT_SETTINGS,
    );
    expect(new Set(fields.map((f) => f.key)).size).toBe(8);
    const masterCopy = bytes.slice();
    const values = buildValues(
      { fullName: 'Señora María Dela Cruz ✓', purok: 'Purok 1', birthdate: '2005-03-14', civilStatus: 'Single' },
      'Medical Assistance',
      DEFAULT_SETTINGS,
      'SK-ST-2026-0001',
      new Date(2026, 11, 11),
    );
    expect(values.address).toBe('Purok 1, Barangay San Teodoro, Mabini, Batangas');
    const out = await stampPdf(bytes, fields, values); // ✓ is not WinAnsi and must be dropped, not throw
    expect(out.length).toBeGreaterThan(bytes.length);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(1);
    expect(bytes).toEqual(masterCopy);
  });
});

describe('rotated pages', () => {
  it.each([0, 90, 180, 270])('stamps upright at the clicked spot on a %i° page (checked by pdf.js)', async (angle) => {
    const { getDocument, Util } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const src = await PDFDocument.create();
    src.addPage([612, 792]).setRotation(degrees(angle));
    // a field clicked 100pt from the left and 200pt up on the page as the clerk sees it
    const field = { id: 'f', key: 'fullName' as const, label: 'Full Name', page: 0, x: 100, y: 200, fontSize: 12 };
    const out = await stampPdf(await src.save(), [field], { fullName: 'JUAN' });

    const task = getDocument({ data: out });
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const vp = page.getViewport({ scale: 1 });
    const item = (await page.getTextContent()).items.find((i) => 'str' in i && i.str === 'JUAN') as { transform: number[] };
    const [a, b, , , e, f] = Util.transform(vp.transform, item.transform); // text matrix in screen space (y down)
    expect(e).toBeCloseTo(100, 0);
    expect(vp.height - f).toBeCloseTo(200, 0);
    expect(a).toBeGreaterThan(0); // runs left-to-right…
    expect(Math.abs(b)).toBeLessThan(1e-6); // …with no tilt
    await task.destroy();
  });

  it('maps displayed corners back to the unrotated page', () => {
    const box = { x: 0, y: 0, width: 612, height: 792 };
    expect(displayToPage(0, 0, box, 90)).toEqual({ x: 612, y: 0, rotate: 90 });
    expect(displayToPage(0, 0, box, 180)).toEqual({ x: 612, y: 792, rotate: 180 });
    expect(displayToPage(0, 0, box, -90)).toEqual({ x: 0, y: 792, rotate: 270 });
    expect(displayToPage(5, 7, { x: 10, y: 20, width: 100, height: 100 }, 0)).toEqual({ x: 15, y: 27, rotate: 0 });
  });
});

describe('whiteout patches', () => {
  it('maps a displayed box to the unrotated page on every rotation', () => {
    const box = { x: 0, y: 0, width: 612, height: 792 };
    expect(displayRectToPage(100, 200, 150, 20, box, 0)).toEqual({ x: 100, y: 200, width: 150, height: 20 });
    // 90°: a wide box on screen is a tall box on the unrotated page
    expect(displayRectToPage(100, 200, 150, 20, box, 90)).toEqual({ x: 392, y: 100, width: 20, height: 150 });
    expect(displayRectToPage(100, 200, 150, 20, box, 180)).toEqual({ x: 362, y: 572, width: 150, height: 20 });
  });

  it.each([0, 90, 270])('draws the patch first and its text upright inside the box on a %i° page', async (angle) => {
    const { getDocument, Util } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const src = await PDFDocument.create();
    src.addPage([612, 792]).setRotation(degrees(angle));
    const fields = [
      // the resident field is listed FIRST on purpose: patches must still be drawn before it
      { id: 'a', key: 'fullName' as const, label: 'Full Name', page: 0, x: 300, y: 500, fontSize: 12 },
      { id: 'p', key: 'patch' as const, label: 'Whiteout 1', page: 0, x: 100, y: 200, fontSize: 10, width: 150, height: 20, text: 'HON. NEW NAME' },
      { id: 'q', key: 'patch' as const, label: 'Whiteout 2', page: 0, x: 50, y: 50, fontSize: 10, width: 0, height: 20, text: 'SKIPPED' },
    ];
    const out = await stampPdf(await src.save(), fields, { fullName: 'JUAN' });

    const task = getDocument({ data: out });
    const page = await (await task.promise).getPage(1);
    const vp = page.getViewport({ scale: 1 });
    const items = (await page.getTextContent()).items.filter((i) => 'str' in i && i.str.trim()) as { str: string; transform: number[] }[];
    expect(items.map((i) => i.str)).toEqual(['HON. NEW NAME', 'JUAN']); // patch text first; zero-width patch ignored
    const [a, b, , , e, f] = Util.transform(vp.transform, items[0].transform);
    expect(e).toBeCloseTo(103, 0); // 3pt inside the left edge
    expect(vp.height - f).toBeCloseTo(206.5, 0); // (20 - 10*0.7)/2 above the box bottom
    expect(a).toBeGreaterThan(0);
    expect(Math.abs(b)).toBeLessThan(1e-6);
    await task.destroy();
  });
});

describe('backup', () => {
  it('round-trips binary blobs through base64', async () => {
    const data = new Uint8Array(100_000).map((_, i) => i % 256);
    const back = base64ToBlob(await blobToBase64(new Blob([data])));
    expect(new Uint8Array(await back.arrayBuffer())).toEqual(data);
  });

  it('escapes CSV cells', () => {
    const csv = logsToCsv([
      { controlNo: 'SK-1', issuedAt: new Date(2026, 0, 1), residentName: 'Cruz, "Jun"', templateTitle: 'X', purpose: 'a\nb', feePaid: 50 },
    ]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('"Cruz, ""Jun"""');
    expect(csv).toContain('"a\nb"');
    expect(csv.endsWith(',50')).toBe(true);
  });
});

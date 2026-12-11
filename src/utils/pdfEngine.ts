import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont } from 'pdf-lib';
import type { FieldKey, Resident, Settings, TemplateField } from '../db/database';
import { ageFrom, birthdateLabel, longDate } from './format';

export type StampValues = Partial<Record<FieldKey, string>>;

/** Person details as typed at the desk (a saved resident or a new, unsaved one). */
export type PersonDraft = Omit<Resident, 'id' | 'age' | 'updatedAt'>;

export function buildValues(
  person: PersonDraft | null,
  purpose: string,
  settings: Settings,
  controlNo: string,
  date = new Date(),
): StampValues {
  const age = person ? ageFrom(person.birthdate) : null;
  return {
    fullName: person?.fullName.trim().toUpperCase(),
    address: person?.purok ? `${person.purok}, ${settings.barangay}, ${settings.municipality}` : undefined,
    age: age != null ? String(age) : undefined,
    birthdate: person ? birthdateLabel(person.birthdate) : undefined,
    civilStatus: person?.civilStatus,
    purpose: purpose.trim(),
    dateIssued: longDate(date),
    controlNo,
  };
}

/** Screen click (px inside the displayed page) → pdf-lib coordinates (pt, origin bottom-left). */
export function screenToPdf(
  clickX: number,
  clickY: number,
  displayW: number,
  displayH: number,
  pageW: number,
  pageH: number,
) {
  // +2pt lifts the text baseline so it sits on the blank line instead of through it
  return {
    x: Math.round((clickX / displayW) * pageW),
    y: Math.round(pageH - (clickY / displayH) * pageH) + 2,
  };
}

/**
 * Field coordinates are saved as the page is DISPLAYED (pdf.js applies the page's /Rotate when the
 * mapper renders it). pdf-lib draws in the UNROTATED page space, so convert back: (X, Y) is the
 * point from the displayed page's bottom-left; box is the page's crop box; angle is /Rotate (clockwise).
 */
export function displayToPage(
  X: number,
  Y: number,
  box: { x: number; y: number; width: number; height: number },
  angle: number,
): { x: number; y: number; rotate: number } {
  const { width: w, height: h } = box;
  const r = (((Math.round(angle / 90) * 90) % 360) + 360) % 360;
  const [x, y] =
    r === 90 ? [w - Y, X] : r === 180 ? [w - X, h - Y] : r === 270 ? [Y, h - X] : [X, Y];
  // rotate (counter-clockwise, pdf-lib) undoes the viewer's clockwise turn so text reads upright
  return { x: x + box.x, y: y + box.y, rotate: r };
}

/** A displayed rectangle → the unrotated page rectangle (90° turns keep it axis-aligned). */
export function displayRectToPage(
  X: number,
  Y: number,
  w: number,
  h: number,
  box: { x: number; y: number; width: number; height: number },
  angle: number,
) {
  const a = displayToPage(X, Y, box, angle);
  const b = displayToPage(X + w, Y + h, box, angle);
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}

/** Standard PDF fonts only cover WinAnsi; drop anything they cannot draw (ñ/Ñ are kept). */
function drawable(text: string, font: PDFFont): string {
  const ok = new Set(font.getCharacterSet());
  return [...text].filter((c) => ok.has(c.codePointAt(0)!)).join('');
}

/** Copies the master PDF and writes the values at each mapped field. The master bytes are never modified. */
export async function stampPdf(
  master: Blob | ArrayBuffer | Uint8Array,
  fields: TemplateField[],
  values: StampValues,
): Promise<Uint8Array> {
  const bytes = master instanceof Blob ? await master.arrayBuffer() : master;
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  // Whiteout patches go down first so resident data is never hidden under a white box
  for (const f of fields.filter((f) => f.key === 'patch')) {
    const page = pages[f.page];
    if (!page || !f.width || !f.height) continue;
    const box = page.getCropBox();
    const angle = page.getRotation().angle;
    page.drawRectangle({ ...displayRectToPage(f.x, f.y, f.width, f.height, box, angle), color: rgb(1, 1, 1) });
    const text = drawable(f.text?.trim() ?? '', font);
    if (!text) continue;
    // 0.7 ≈ cap height of Helvetica, so the text sits vertically centred in the box
    const p = displayToPage(f.x + 3, f.y + (f.height - f.fontSize * 0.7) / 2, box, angle);
    page.drawText(text, { x: p.x, y: p.y, rotate: degrees(p.rotate), size: f.fontSize, font, color: rgb(0, 0, 0) });
  }
  for (const f of fields) {
    if (f.key === 'patch') continue;
    const text = drawable(values[f.key] ?? '', font);
    const page = pages[f.page];
    if (!text || !page) continue;
    const p = displayToPage(f.x, f.y, page.getCropBox(), page.getRotation().angle);
    page.drawText(text, { x: p.x, y: p.y, rotate: degrees(p.rotate), size: f.fontSize, font, color: rgb(0.06, 0.12, 0.3) });
  }
  return doc.save();
}

export const pdfBlob = (bytes: Uint8Array) => new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });

/** Reads page count; throws a plain-language error for files that are not PDFs. */
export async function inspectPdf(file: Blob): Promise<{ pageCount: number }> {
  try {
    const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
    return { pageCount: doc.getPageCount() };
  } catch {
    throw new Error('This file could not be opened as a PDF. Please choose a different file.');
  }
}

let printFrame: HTMLIFrameElement | null = null;
let printUrl: string | null = null;

/** Opens the browser print dialog for a PDF without leaving the page. */
export function printPdf(blob: Blob) {
  printFrame?.remove();
  if (printUrl) URL.revokeObjectURL(printUrl); // previous print job is finished by the time a new one starts
  printUrl = URL.createObjectURL(blob);
  const url = printUrl;
  const frame = document.createElement('iframe');
  // Chrome only loads the PDF viewer for a rendered frame, so it is shrunk rather than display:none
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  frame.src = url;
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      window.open(url, '_blank');
    }
  };
  document.body.appendChild(frame);
  printFrame = frame;
}

import { db, type IssuedLog, type Resident, type Settings, type Template } from '../db/database';

const APP = 'sk-express-desk';
const VERSION = 1;

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  // chunked: spreading a multi-MB array into fromCharCode at once overflows the call stack
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function base64ToBlob(b64: string, type = 'application/pdf'): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** Whole vault (templates, residents, logs, settings) as one JSON file for a USB flash drive. */
export async function exportVault(): Promise<Blob> {
  const [templates, residents, logs, settings] = await Promise.all([
    db.templates.toArray(),
    db.residents.toArray(),
    db.issuedLogs.toArray(),
    db.settings.toArray(),
  ]);
  const data = {
    app: APP,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    templates: await Promise.all(templates.map(async (t) => ({ ...t, pdfBlob: await blobToBase64(t.pdfBlob) }))),
    residents,
    issuedLogs: await Promise.all(logs.map(async (l) => ({ ...l, issuedPdfBlob: await blobToBase64(l.issuedPdfBlob) }))),
  };
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

/** Replaces everything on this computer with the backup's contents. Validates the file before touching the vault. */
export async function restoreVault(file: Blob) {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('This file is not a valid backup.');
  }
  if (data.app !== APP || data.version !== VERSION) throw new Error('This file is not an SK Express Desk backup.');
  const arr = (k: string) => {
    if (!Array.isArray(data[k])) throw new Error(`The backup is missing its ${k} list.`);
    return data[k] as Record<string, unknown>[];
  };

  const templates = arr('templates').map(
    (t) => ({ ...t, pdfBlob: base64ToBlob(String(t.pdfBlob)), createdAt: new Date(String(t.createdAt)) }) as Template,
  );
  const residents = arr('residents').map((r) => ({ ...r, updatedAt: new Date(String(r.updatedAt)) }) as Resident);
  const logs = arr('issuedLogs').map(
    (l) => ({ ...l, issuedPdfBlob: base64ToBlob(String(l.issuedPdfBlob)), issuedAt: new Date(String(l.issuedAt)) }) as IssuedLog,
  );
  const settings = arr('settings') as unknown as Settings[];

  await db.transaction('rw', [db.templates, db.residents, db.issuedLogs, db.settings], async () => {
    await Promise.all([db.templates.clear(), db.residents.clear(), db.issuedLogs.clear(), db.settings.clear()]);
    // ids are kept so each log still points at its resident and template
    await db.templates.bulkAdd(templates);
    await db.residents.bulkAdd(residents);
    await db.issuedLogs.bulkAdd(logs);
    await db.settings.bulkAdd(settings);
  });
  return { templates: templates.length, residents: residents.length, logs: logs.length };
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function logsToCsv(logs: Pick<IssuedLog, 'controlNo' | 'issuedAt' | 'residentName' | 'templateTitle' | 'purpose' | 'feePaid'>[]): string {
  const rows = [
    ['Control No.', 'Date & Time', 'Name', 'Document', 'Purpose', 'Fee Paid (PHP)'],
    ...logs.map((l) => [
      l.controlNo,
      l.issuedAt.toLocaleString('en-PH'),
      l.residentName,
      l.templateTitle,
      l.purpose,
      l.feePaid,
    ]),
  ];
  // BOM so Excel opens names with ñ correctly
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

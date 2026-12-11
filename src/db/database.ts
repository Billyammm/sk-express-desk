import Dexie, { type EntityTable } from 'dexie';

export type Category = 'Clearance' | 'Indigency' | 'Notary' | 'SK Youth' | 'Residency' | 'Other';
export const CATEGORIES: Category[] = ['Indigency', 'Clearance', 'Notary', 'SK Youth', 'Residency', 'Other'];

export type FieldKey =
  | 'fullName'
  | 'address'
  | 'age'
  | 'birthdate'
  | 'civilStatus'
  | 'purpose'
  | 'dateIssued'
  | 'controlNo';

export const FIELD_LABELS: Record<FieldKey, string> = {
  fullName: 'Full Name',
  address: 'Purok/Address',
  age: 'Age',
  birthdate: 'Birthdate',
  civilStatus: 'Civil Status',
  purpose: 'Purpose',
  dateIssued: 'Date Issued',
  controlNo: 'Control No.',
};

/**
 * x/y are PDF points from the bottom-left of the page AS DISPLAYED (rotation already applied);
 * stampPdf converts them to the unrotated page space. page is 0-based.
 */
export interface TemplateField {
  id: string;
  /** 'patch' = whiteout box that hides old printed text, optionally with fixed replacement text. */
  key: FieldKey | 'patch';
  label: string;
  page: number;
  /** Data fields: text baseline start. Patches: the box's bottom-left corner. */
  x: number;
  y: number;
  fontSize: number;
  width?: number; // patch only (pt)
  height?: number; // patch only (pt)
  text?: string; // patch only: static text printed on the white box
}

export interface Template {
  id: number;
  title: string;
  category: Category;
  defaultFee: number;
  pdfBlob: Blob; // master file: never rewritten, only copied when stamping
  pageCount: number;
  fields: TemplateField[];
  createdAt: Date;
}

export type CivilStatus = 'Single' | 'Married' | 'Widowed' | 'Separated';
export const CIVIL_STATUSES: CivilStatus[] = ['Single', 'Married', 'Widowed', 'Separated'];

export interface Resident {
  id: number;
  fullName: string;
  purok: string;
  birthdate: string; // yyyy-mm-dd
  age: number;
  civilStatus: CivilStatus;
  schoolOrOrg?: string;
  contactNo?: string;
  updatedAt: Date;
}

export interface IssuedLog {
  id: number;
  controlNo: string;
  residentId: number;
  residentName: string;
  templateId: number;
  templateTitle: string;
  purpose: string;
  feePaid: number;
  issuedPdfBlob: Blob;
  issuedAt: Date;
}

/** Editable office identity + the control-number counter (single row, id 'office'). */
export interface Settings {
  id: 'office';
  officeName: string;
  barangay: string;
  municipality: string;
  prefix: string;
  nextNo: number;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'office',
  officeName: 'Office of the Sangguniang Kabataan',
  barangay: 'Barangay San Teodoro',
  municipality: 'Mabini, Batangas',
  prefix: 'SK-ST-2026-',
  nextNo: 1,
};

class DeskDB extends Dexie {
  templates!: EntityTable<Template, 'id'>;
  residents!: EntityTable<Resident, 'id'>;
  issuedLogs!: EntityTable<IssuedLog, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor() {
    super('sk-express-desk');
    this.version(1).stores({
      templates: '++id, title, category',
      residents: '++id, fullName, purok',
      issuedLogs: '++id, controlNo, residentId, templateId, issuedAt',
      settings: 'id',
    });
  }
}

export const db = new DeskDB();

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('office')) ?? DEFAULT_SETTINGS;
}

export function formatControlNo(s: Pick<Settings, 'prefix'>, n: number): string {
  return s.prefix + String(n).padStart(4, '0');
}

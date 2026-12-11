import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { db, getSettings, FIELD_LABELS, type Category, type FieldKey, type Settings, type TemplateField } from '../db/database';
import { pdfBlob } from './pdfEngine';

interface Starter {
  title: string;
  category: Category;
  defaultFee: number;
  statement: string;
}

const STARTERS: Starter[] = [
  {
    title: 'Certificate of Indigency',
    category: 'Indigency',
    defaultFee: 0,
    statement:
      'This further certifies that the above-named person belongs to an indigent family in this barangay and has no sufficient source of income. This certification is issued upon request for the purpose stated above.',
  },
  {
    title: 'Barangay Clearance',
    category: 'Clearance',
    defaultFee: 50,
    statement:
      'This further certifies that the above-named person has no derogatory record on file with this office as of the date of issuance. This clearance is issued upon request for the purpose stated above.',
  },
  {
    title: 'Notary Endorsement',
    category: 'Notary',
    defaultFee: 0,
    statement:
      'This office respectfully endorses the above-named person to the Notary Public for the notarization of the documents required for the purpose stated above.',
  },
  {
    title: 'Certificate of KK Membership',
    category: 'SK Youth',
    defaultFee: 0,
    statement:
      'This further certifies that the above-named person is a registered member of the Katipunan ng Kabataan (KK) of this barangay, aged fifteen (15) to thirty (30) years old, pursuant to Republic Act No. 10742 (SK Reform Act of 2015).',
  },
];

const NAVY = rgb(0.06, 0.15, 0.27);
const EMERALD = rgb(0.06, 0.6, 0.45);
const GRAY = rgb(0.35, 0.4, 0.47);

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function centered(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = NAVY) {
  page.drawText(text, { x: (page.getWidth() - font.widthOfTextAtSize(text, size)) / 2, y, font, size, color });
}

/** Builds one Letter-size starter certificate and returns its bytes + pre-mapped field coordinates. */
export async function buildStarter(starter: Starter, s: Settings) {
  const doc = await PDFDocument.create();
  doc.setTitle(starter.title);
  const page = doc.addPage([612, 792]);
  const times = await doc.embedFont(StandardFonts.TimesRoman);
  const bold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const fields: TemplateField[] = [];

  const blank = (key: FieldKey, label: string, labelX: number, lineX1: number, lineX2: number, y: number) => {
    page.drawText(label, { x: labelX, y, font: bold, size: 12, color: NAVY });
    page.drawLine({ start: { x: lineX1, y: y - 3 }, end: { x: lineX2, y: y - 3 }, thickness: 0.8, color: GRAY });
    fields.push({ id: crypto.randomUUID(), key, label: FIELD_LABELS[key], page: 0, x: lineX1 + 4, y: y - 1, fontSize: 12 });
  };

  centered(page, 'Republic of the Philippines', 748, times, 11);
  centered(page, `Province of ${s.municipality.split(',').pop()!.trim()}`, 734, times, 11);
  centered(page, `Municipality of ${s.municipality.split(',')[0].trim()}`, 720, times, 11);
  centered(page, s.barangay.toUpperCase(), 704, bold, 13);
  centered(page, s.officeName.toUpperCase(), 686, bold, 15, EMERALD);
  page.drawRectangle({ x: 60, y: 672, width: 492, height: 2.5, color: EMERALD });

  blank('controlNo', 'Control No.:', 360, 438, 552, 648);
  centered(page, starter.title.toUpperCase(), 600, bold, 20);
  page.drawText('TO WHOM IT MAY CONCERN:', { x: 72, y: 560, font: bold, size: 12, color: NAVY });

  let y = 536;
  for (const l of wrap(
    `This is to certify that the person named below is a bona fide resident of ${s.barangay}, ${s.municipality}:`,
    times, 12, 468,
  )) {
    page.drawText(l, { x: 96, y, font: times, size: 12, color: NAVY });
    y -= 16;
  }

  blank('fullName', 'Name:', 72, 180, 552, 480);
  blank('address', 'Address:', 72, 180, 552, 450);
  blank('age', 'Age:', 72, 180, 260, 420);
  blank('birthdate', 'Birthdate:', 290, 360, 552, 420);
  blank('civilStatus', 'Civil Status:', 72, 180, 552, 390);
  blank('purpose', 'Purpose:', 72, 180, 552, 360);

  y = 320;
  for (const l of wrap(starter.statement, times, 12, 468)) {
    page.drawText(l, { x: 96, y, font: times, size: 12, color: NAVY });
    y -= 16;
  }

  blank('dateIssued', 'Issued on:', 72, 180, 400, 236);
  page.drawText(`at ${s.barangay}, ${s.municipality}.`, { x: 180, y: 216, font: times, size: 12, color: NAVY });

  page.drawLine({ start: { x: 340, y: 136 }, end: { x: 552, y: 136 }, thickness: 0.8, color: NAVY });
  page.drawText('SK Chairperson', { x: 446 - bold.widthOfTextAtSize('SK Chairperson', 12) / 2, y: 120, font: bold, size: 12, color: NAVY });
  page.drawText('Signature over printed name', { x: 446 - italic.widthOfTextAtSize('Signature over printed name', 10) / 2, y: 106, font: italic, size: 10, color: GRAY });
  page.drawText('Not valid without the official dry seal.', { x: 72, y: 72, font: italic, size: 10, color: GRAY });

  return { bytes: await doc.save(), fields };
}

/** First run only: fills an empty vault with the four Brgy. San Teodoro starter templates. */
export async function seedIfEmpty() {
  if ((await db.templates.count()) > 0) return;
  const s = await getSettings();
  // PDFs are built outside the transaction: awaiting non-Dexie work inside one would auto-commit it
  const built = await Promise.all(STARTERS.map((st) => buildStarter(st, s)));
  await db.transaction('rw', db.templates, async () => {
    if ((await db.templates.count()) > 0) return; // another tab seeded first
    await db.templates.bulkAdd(
      STARTERS.map((st, i) => ({
        title: st.title,
        category: st.category,
        defaultFee: st.defaultFee,
        pdfBlob: pdfBlob(built[i].bytes),
        pageCount: 1,
        fields: built[i].fields,
        createdAt: new Date(),
      })),
    );
  });
}


/** Whole years between a yyyy-mm-dd birthdate and today; null when the date is missing or invalid. */
export function ageFrom(birthdate: string, today = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdate);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < mo || (today.getMonth() + 1 === mo && today.getDate() < d)) age--;
  return age >= 0 && age < 150 ? age : null;
}

/** Katipunan ng Kabataan membership range under RA 10742. */
export const isKK = (age: number | null | undefined) => age != null && age >= 15 && age <= 30;

export const peso = (n: number) =>
  '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

export const longDate = (d: Date) =>
  d.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });

export function birthdateLabel(birthdate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdate);
  return m ? longDate(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : '';
}

export function dayRange(d = new Date()): [Date, Date] {
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return [start, new Date(start.getTime() + 86_400_000 - 1)];
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Local yyyy-mm-dd (toISOString would give yesterday's date before 8 AM in PH time). */
export const todayStamp = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

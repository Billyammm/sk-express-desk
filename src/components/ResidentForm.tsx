import { CIVIL_STATUSES, type CivilStatus } from '../db/database';
import type { PersonDraft } from '../utils/pdfEngine';
import { ageFrom, isKK } from '../utils/format';
import KKBadge from './KKBadge';
import { inputClass } from './ui';

export const EMPTY_PERSON: PersonDraft = {
  fullName: '',
  purok: '',
  birthdate: '',
  civilStatus: 'Single',
  schoolOrOrg: '',
  contactNo: '',
};

interface Props {
  value: PersonDraft;
  onChange: (p: PersonDraft) => void;
  idPrefix: string;
}

export default function ResidentForm({ value, onChange, idPrefix }: Props) {
  const set = <K extends keyof PersonDraft>(k: K, v: PersonDraft[K]) => onChange({ ...value, [k]: v });
  const age = ageFrom(value.birthdate);
  const id = (k: string) => `${idPrefix}-${k}`;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="sm:col-span-2" htmlFor={id('name')}>
        <span className="font-medium text-slate-700">Full name *</span>
        <input id={id('name')} className={inputClass} value={value.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="e.g. Juan M. Dela Cruz" autoComplete="off" />
      </label>
      <label htmlFor={id('purok')}>
        <span className="font-medium text-slate-700">Purok / Sitio</span>
        <input id={id('purok')} className={inputClass} value={value.purok} onChange={(e) => set('purok', e.target.value)} placeholder="e.g. Purok 2" />
      </label>
      <label htmlFor={id('bday')}>
        <span className="font-medium text-slate-700">
          Birthdate {age != null && <span className="text-slate-500">· {age} yrs</span>} {isKK(age) && <KKBadge />}
        </span>
        <input id={id('bday')} type="date" className={inputClass} value={value.birthdate} onChange={(e) => set('birthdate', e.target.value)} />
      </label>
      <label htmlFor={id('civil')}>
        <span className="font-medium text-slate-700">Civil status</span>
        <select id={id('civil')} className={inputClass} value={value.civilStatus} onChange={(e) => set('civilStatus', e.target.value as CivilStatus)}>
          {CIVIL_STATUSES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label htmlFor={id('contact')}>
        <span className="font-medium text-slate-700">Contact no. (optional)</span>
        <input id={id('contact')} className={inputClass} inputMode="tel" value={value.contactNo ?? ''} onChange={(e) => set('contactNo', e.target.value)} placeholder="09XX XXX XXXX" />
      </label>
      <label className="sm:col-span-2" htmlFor={id('school')}>
        <span className="font-medium text-slate-700">School / Organization (optional)</span>
        <input id={id('school')} className={inputClass} value={value.schoolOrOrg ?? ''} onChange={(e) => set('schoolOrOrg', e.target.value)} placeholder="For scholarship & youth endorsements" />
      </label>
    </div>
  );
}


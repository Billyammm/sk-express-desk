import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Printer, Search, UserPlus, X } from 'lucide-react';
import { db, type IssuedLog, type Resident } from '../db/database';
import type { PersonDraft } from '../utils/pdfEngine';
import { printPdf } from '../utils/pdfEngine';
import { ageFrom, isKK, longDate, peso } from '../utils/format';
import ResidentForm, { EMPTY_PERSON } from '../components/ResidentForm';
import KKBadge from '../components/KKBadge';
import { card, chip, inputClass } from '../components/ui';

const LIMIT = 200; // shortcut: plain list capped at 200 rows; add virtualization if the directory grows past a few thousand

function Drawer({ resident, onClose }: { resident: Resident | null; onClose: () => void }) {
  const [draft, setDraft] = useState<PersonDraft>(() =>
    resident
      ? { fullName: resident.fullName, purok: resident.purok, birthdate: resident.birthdate, civilStatus: resident.civilStatus, schoolOrOrg: resident.schoolOrOrg ?? '', contactNo: resident.contactNo ?? '' }
      : EMPTY_PERSON,
  );
  const [msg, setMsg] = useState('');
  const logs = useLiveQuery(
    (): Promise<IssuedLog[]> =>
      resident ? db.issuedLogs.where('residentId').equals(resident.id).reverse().sortBy('issuedAt') : Promise.resolve([]),
    [resident?.id],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function save() {
    const fullName = draft.fullName.trim();
    if (!fullName) return setMsg('Full name is required.');
    const row = { ...draft, fullName, age: ageFrom(draft.birthdate) ?? 0, updatedAt: new Date() };
    if (resident) await db.residents.update(resident.id, row);
    else await db.residents.add(row);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={resident ? resident.fullName : 'Add person'}
        className="h-full w-full max-w-xl overflow-y-auto bg-slate-50 p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-navy-900">{resident ? 'Person details' : 'Add person'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-lg hover:bg-slate-200" autoFocus>
            <X className="size-6" aria-hidden />
          </button>
        </div>

        <section className={`${card} mt-4`}>
          <ResidentForm value={draft} onChange={setDraft} idPrefix="dir" />
          <button type="button" onClick={save} className="mt-4 min-h-12 w-full rounded-xl bg-navy-900 font-bold text-white hover:bg-navy-800">
            Save person
          </button>
          {msg && <p role="alert" className="mt-2 text-red-700">{msg}</p>}
        </section>

        {resident && (
          <section className={`${card} mt-4`}>
            <h3 className="text-lg font-bold text-navy-900">Documents issued ({logs?.length ?? 0})</h3>
            <ul className="mt-3 space-y-3">
              {logs?.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                  <div>
                    <p className="font-semibold">{l.templateTitle}</p>
                    <p className="text-slate-600">
                      <span className="font-mono tabular-nums">{l.controlNo}</span> · {longDate(l.issuedAt)} · {l.feePaid ? peso(l.feePaid) : 'Free'}
                    </p>
                    <p className="text-slate-600">{l.purpose}</p>
                  </div>
                  <button type="button" onClick={() => printPdf(l.issuedPdfBlob)} className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-emerald-600 px-3 font-semibold text-white hover:bg-emerald-700">
                    <Printer className="size-5" aria-hidden /> Reprint PDF
                  </button>
                </li>
              ))}
              {logs?.length === 0 && <li className="text-slate-600">No documents issued yet.</li>}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}

export default function Directory() {
  const [q, setQ] = useState('');
  const [kkOnly, setKkOnly] = useState(false);
  const [open, setOpen] = useState<Resident | 'new' | null>(null);
  const people =
    useLiveQuery(() => {
      const needle = q.trim().toLowerCase();
      return db.residents
        .orderBy('fullName')
        .filter((r) => r.fullName.toLowerCase().includes(needle) && (!kkOnly || isKK(ageFrom(r.birthdate))))
        .limit(LIMIT)
        .toArray();
    }, [q, kkOnly]) ?? [];

  return (
    <div className="space-y-5">
      <section className={`${card} flex flex-wrap items-end gap-3`}>
        <label className="relative min-w-64 flex-1">
          <span className="font-medium text-slate-700">Search by name</span>
          <Search className="pointer-events-none absolute bottom-3 left-3 size-5 text-slate-400" aria-hidden />
          <input className={`${inputClass} pl-10`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Dela Cruz" />
        </label>
        <div className="flex gap-2" role="group" aria-label="Show">
          <button type="button" className={chip(!kkOnly)} aria-pressed={!kkOnly} onClick={() => setKkOnly(false)}>All Residents</button>
          <button type="button" className={chip(kkOnly)} aria-pressed={kkOnly} onClick={() => setKkOnly(true)}>KK Youth 15–30</button>
        </div>
        <button type="button" onClick={() => setOpen('new')} className="flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-4 font-bold text-white hover:bg-emerald-700">
          <UserPlus className="size-5" aria-hidden /> Add person
        </button>
      </section>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {people.map((r) => {
          const age = ageFrom(r.birthdate);
          return (
            <li key={r.id}>
              <button type="button" onClick={() => setOpen(r)} className={`${card} min-h-24 w-full text-left hover:ring-emerald-500`}>
                <p className="text-lg font-semibold text-slate-900">{r.fullName}</p>
                <p className="text-slate-600">
                  {r.purok || 'No purok'} · {age ?? '?'} yrs · {r.civilStatus}
                </p>
                {isKK(age) && <KKBadge />}
              </button>
            </li>
          );
        })}
      </ul>
      {people.length === 0 && <p className="text-slate-600">No one found. People are added here automatically when you print a document for them.</p>}
      {people.length === LIMIT && <p className="text-slate-600">Showing the first {LIMIT}. Type a name to narrow the list.</p>}

      {open && <Drawer key={open === 'new' ? 'new' : open.id} resident={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
    </div>
  );
}

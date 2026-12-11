import { useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, FileText, Loader2, Printer, Search, UserPlus, UserSearch, X } from 'lucide-react';
import { db, getSettings, DEFAULT_SETTINGS, formatControlNo, type Category, type Resident } from '../db/database';
import { buildValues, pdfBlob, printPdf, stampPdf, type PersonDraft } from '../utils/pdfEngine';
import { ageFrom, isKK, peso } from '../utils/format';
import ResidentForm, { EMPTY_PERSON } from '../components/ResidentForm';
import { card, chip, inputClass } from '../components/ui';
import KKBadge from '../components/KKBadge';
import { useObjectUrl } from '../components/useObjectUrl';

const PURPOSES = [
  'Educational / Scholarship Assistance',
  'Medical Assistance',
  'Employment',
  'Notary / Affidavit Requirement',
  'Valid ID / Bank Requirement',
];
type Filter = 'All' | Category;
const FILTERS: Filter[] = ['All', 'Indigency', 'Clearance', 'Notary', 'SK Youth', 'Residency'];

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: ReactNode }) {
  return (
    <section className={card} aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="flex items-center gap-3 text-lg font-bold text-navy-900">
        <span className={`grid size-9 shrink-0 place-items-center rounded-full text-white ${done ? 'bg-emerald-600' : 'bg-navy-900'}`}>
          {done ? <Check className="size-5" aria-label="done" /> : n}
        </span>
        Step {n} — {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function IssueDesk() {
  const settings = useLiveQuery(getSettings) ?? DEFAULT_SETTINGS;
  const templates = useLiveQuery(() => db.templates.orderBy('title').toArray()) ?? [];

  const [tq, setTq] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const [templateId, setTemplateId] = useState<number>();
  const template = templates.find((t) => t.id === templateId);

  const [mode, setMode] = useState<'search' | 'new'>('search');
  const [rq, setRq] = useState('');
  const [resident, setResident] = useState<Resident>();
  const [draft, setDraft] = useState<PersonDraft>(EMPTY_PERSON);
  const matches =
    useLiveQuery(() => {
      const q = rq.trim().toLowerCase();
      return q ? db.residents.filter((r) => r.fullName.toLowerCase().includes(q)).limit(8).toArray() : [];
    }, [rq]) ?? [];

  const [purpose, setPurpose] = useState('');
  const [fee, setFee] = useState(0);
  const [preview, setPreview] = useState<Blob>();
  const previewUrl = useObjectUrl(preview);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();

  const person: PersonDraft | null = mode === 'new' ? draft : (resident ?? null);
  const controlNo = formatControlNo(settings, settings.nextNo);

  // Live preview: re-stamp shortly after the clerk stops typing
  useEffect(() => {
    if (!template) return setPreview(undefined);
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const bytes = await stampPdf(template.pdfBlob, template.fields, buildValues(person, purpose, settings, controlNo));
        if (!stale) setPreview(pdfBlob(bytes));
      } catch {
        if (!stale) setMsg({ ok: false, text: 'The preview could not be made from this template.' });
      }
    }, 250);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [template, person, purpose, settings, controlNo]);

  const visible = templates.filter(
    (t) => (filter === 'All' || t.category === filter) && t.title.toLowerCase().includes(tq.trim().toLowerCase()),
  );

  async function saveAndPrint() {
    setMsg(undefined);
    if (!template) return setMsg({ ok: false, text: 'Choose a document in Step 1.' });
    if (!person?.fullName.trim()) return setMsg({ ok: false, text: 'Choose or type the person’s name in Step 2.' });
    if (!purpose.trim()) return setMsg({ ok: false, text: 'Pick or type a purpose in Step 3.' });
    if (!Number.isFinite(fee) || fee < 0) return setMsg({ ok: false, text: 'The fee must be ₱0 or more.' });

    setBusy(true);
    try {
      const s = await getSettings();
      const no = s.nextNo;
      const cn = formatControlNo(s, no);
      const now = new Date();
      const blob = pdfBlob(await stampPdf(template.pdfBlob, template.fields, buildValues(person, purpose, s, cn, now)));
      const name = person.fullName.trim();

      await db.transaction('rw', [db.settings, db.residents, db.issuedLogs], async () => {
        const cur = await getSettings();
        // the number printed on the PDF must be the one we consume; never skip or reuse
        if (cur.nextNo !== no) throw new Error('Another window issued a document at the same time. Please press Save & Print again.');
        const residentId =
          mode === 'search' && resident
            ? resident.id
            : await db.residents.add({ ...person, fullName: name, age: ageFrom(person.birthdate) ?? 0, updatedAt: now });
        await db.issuedLogs.add({
          controlNo: cn,
          residentId,
          residentName: name,
          templateId: template.id,
          templateTitle: template.title,
          purpose: purpose.trim(),
          feePaid: fee,
          issuedPdfBlob: blob,
          issuedAt: now,
        });
        await db.settings.put({ ...cur, nextNo: no + 1 });
      });

      printPdf(blob);
      setMsg({ ok: true, text: `Saved as ${cn}. The print window is opening.` });
      setResident(undefined);
      setDraft(EMPTY_PERSON);
      setRq('');
      setPurpose('');
      setMode('search');
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Saving failed. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5">
        <Step n={1} title="Choose the document" done={!!template}>
          <label className="relative block">
            <span className="sr-only">Search documents</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input className={`${inputClass} mt-0 pl-10`} placeholder="Search e.g. indigency, clearance…" value={tq} onChange={(e) => setTq(e.target.value)} />
          </label>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {FILTERS.map((f) => (
              <button key={f} type="button" className={chip(filter === f)} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {visible.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === templateId}
                onClick={() => {
                  setTemplateId(t.id);
                  setFee(t.defaultFee);
                }}
                className={`flex min-h-20 items-start gap-3 rounded-xl p-4 text-left ring-2 transition-colors ${
                  t.id === templateId ? 'bg-emerald-50 ring-emerald-600' : 'bg-slate-50 ring-transparent hover:ring-slate-300'
                }`}
              >
                <FileText className="mt-0.5 size-6 shrink-0 text-navy-800" aria-hidden />
                <span>
                  <span className="block font-semibold text-slate-900">{t.title}</span>
                  <span className="text-slate-600">
                    {t.category} · {t.defaultFee ? peso(t.defaultFee) : 'Free'}
                  </span>
                </span>
              </button>
            ))}
            {visible.length === 0 && <p className="text-slate-600 sm:col-span-2">No documents match. Add one in the PDF Template Vault.</p>}
          </div>
        </Step>

        <Step n={2} title="Who is it for?" done={!!person?.fullName.trim()}>
          <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Person source">
            <button type="button" className={chip(mode === 'search')} aria-pressed={mode === 'search'} onClick={() => setMode('search')}>
              <UserSearch className="mr-1.5 inline size-5" aria-hidden /> Saved person
            </button>
            <button type="button" className={chip(mode === 'new')} aria-pressed={mode === 'new'} onClick={() => setMode('new')}>
              <UserPlus className="mr-1.5 inline size-5" aria-hidden /> New person
            </button>
          </div>

          {mode === 'new' ? (
            <>
              <ResidentForm value={draft} onChange={setDraft} idPrefix="desk" />
              <p className="mt-3 text-slate-600">This person is saved to the directory automatically when you print.</p>
            </>
          ) : resident ? (
            <div className="flex items-start justify-between gap-3 rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
              <div>
                <p className="text-lg font-semibold">{resident.fullName}</p>
                <p className="text-slate-700">
                  {resident.purok || 'No purok'} · {ageFrom(resident.birthdate) ?? '?'} yrs · {resident.civilStatus}
                </p>
                {isKK(ageFrom(resident.birthdate)) && <KKBadge />}
              </div>
              <button type="button" onClick={() => setResident(undefined)} className="min-h-11 rounded-lg px-3 text-slate-700 hover:bg-white" aria-label="Choose a different person">
                <X className="size-5" aria-hidden />
              </button>
            </div>
          ) : (
            <>
              <label className="block">
                <span className="font-medium text-slate-700">Type a name</span>
                <input className={inputClass} placeholder="e.g. Dela Cruz" value={rq} onChange={(e) => setRq(e.target.value)} autoComplete="off" />
              </label>
              <ul className="mt-2 divide-y divide-slate-100">
                {matches.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setResident(r)} className="flex min-h-12 w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left hover:bg-slate-50">
                      <span>
                        <span className="font-medium">{r.fullName}</span> <span className="text-slate-600">· {r.purok}</span>
                      </span>
                      {isKK(ageFrom(r.birthdate)) && <KKBadge />}
                    </button>
                  </li>
                ))}
              </ul>
              {rq.trim() && matches.length === 0 && (
                <button
                  type="button"
                  className="mt-2 min-h-11 font-semibold text-emerald-700 underline"
                  onClick={() => {
                    setDraft({ ...EMPTY_PERSON, fullName: rq.trim() });
                    setMode('new');
                  }}
                >
                  Not found — add “{rq.trim()}” as a new person
                </button>
              )}
            </>
          )}
        </Step>

        <Step n={3} title="Purpose & fee" done={!!purpose.trim()}>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Common purposes">
            {PURPOSES.map((p) => (
              <button key={p} type="button" className={chip(purpose === p)} aria-pressed={purpose === p} onClick={() => setPurpose(p)}>
                {p}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_10rem]">
            <label>
              <span className="font-medium text-slate-700">Purpose (or type your own)</span>
              <input className={inputClass} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
            </label>
            <label>
              <span className="font-medium text-slate-700">Fee (₱)</span>
              <input className={`${inputClass} tabular-nums`} type="number" min={0} step="1" value={Number.isFinite(fee) ? fee : ''} onChange={(e) => setFee(e.target.valueAsNumber)} />
            </label>
          </div>
        </Step>
      </div>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <section className={card} aria-label="Live preview">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-navy-900">Live preview</h2>
            <span className="rounded-full bg-navy-50 px-3 py-1 font-mono text-navy-800 tabular-nums">{controlNo}</span>
          </div>
          {previewUrl ? (
            <iframe title="Stamped document preview" src={previewUrl} className="h-[65vh] w-full rounded-lg ring-1 ring-slate-200" />
          ) : (
            <div className="grid h-[65vh] place-items-center rounded-lg bg-slate-50 text-center text-slate-500 ring-1 ring-slate-200">
              <p>
                <FileText className="mx-auto mb-2 size-10" aria-hidden />
                Choose a document in Step 1 to see it here.
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={saveAndPrint}
            disabled={busy}
            className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-lg font-bold text-white shadow hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-6 animate-spin" aria-hidden /> : <Printer className="size-6" aria-hidden />}
            {busy ? 'Saving…' : 'Save & Print Document'}
          </button>
          <p role="status" aria-live="polite" className={`mt-3 min-h-6 font-medium ${msg?.ok ? 'text-emerald-700' : 'text-red-700'}`}>
            {msg?.text}
          </p>
        </section>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Banknote, FileCheck2, FileSpreadsheet, Gift, HardDriveDownload, HardDriveUpload, Printer, Receipt, Settings as Cog } from 'lucide-react';
import { db, getSettings, DEFAULT_SETTINGS, formatControlNo, type Settings } from '../db/database';
import { exportVault, logsToCsv, restoreVault } from '../utils/backup';
import { dayRange, downloadBlob, longDate, peso, todayStamp } from '../utils/format';
import { printPdf } from '../utils/pdfEngine';
import { card, inputClass } from '../components/ui';

function Stat({ icon: Icon, label, value }: { icon: typeof Banknote; label: string; value: string }) {
  return (
    <div className={card}>
      <Icon className="size-7 text-emerald-600" aria-hidden />
      <p className="mt-2 text-slate-600">{label}</p>
      <p className="text-3xl font-bold text-navy-900 tabular-nums">{value}</p>
    </div>
  );
}

function OfficeSettings() {
  const stored = useLiveQuery(getSettings);
  const [form, setForm] = useState<Settings>(DEFAULT_SETTINGS);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (stored) setForm(stored);
  }, [stored]);
  const set = (k: keyof Settings, v: string | number) => setForm({ ...form, [k]: v });

  async function save() {
    if (!form.officeName.trim() || !form.barangay.trim() || !form.prefix.trim()) return setMsg('Office name, barangay and prefix are required.');
    if (!Number.isInteger(form.nextNo) || form.nextNo < 1) return setMsg('Next number must be a whole number of 1 or more.');
    await db.settings.put({ ...form, id: 'office' });
    setMsg('Saved.');
  }

  const text = (k: 'officeName' | 'barangay' | 'municipality' | 'prefix', label: string) => (
    <label>
      <span className="font-medium text-slate-700">{label}</span>
      <input className={inputClass} value={form[k]} onChange={(e) => set(k, e.target.value)} />
    </label>
  );

  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
        <Cog className="size-5" aria-hidden /> Office settings
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {text('officeName', 'Office name')}
        {text('barangay', 'Barangay')}
        {text('municipality', 'Municipality, Province')}
        {text('prefix', 'Control number prefix')}
        <label>
          <span className="font-medium text-slate-700">Next control number</span>
          <input className={inputClass} type="number" min={1} value={Number.isFinite(form.nextNo) ? form.nextNo : ''} onChange={(e) => set('nextNo', e.target.valueAsNumber)} />
        </label>
        <p className="self-end pb-3 text-slate-600">
          Next document: <span className="font-mono font-semibold tabular-nums">{formatControlNo(form, form.nextNo || 1)}</span>
        </p>
      </div>
      <button type="button" onClick={save} className="mt-4 min-h-12 rounded-xl bg-navy-900 px-6 font-bold text-white hover:bg-navy-800">
        Save settings
      </button>
      {msg && <p role="status" className="mt-2 text-emerald-700">{msg}</p>}
    </section>
  );
}

export default function DailyLog() {
  const [start, end] = dayRange();
  const today = useLiveQuery(() => db.issuedLogs.where('issuedAt').between(start, end, true, true).sortBy('issuedAt'), [start.getTime()]) ?? [];
  const free = today.filter((l) => l.feePaid === 0).length;
  const total = today.reduce((s, l) => s + l.feePaid, 0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [busy, setBusy] = useState(false);

  async function backup() {
    setBusy(true);
    try {
      downloadBlob(await exportVault(), `SK-Express-Desk-backup-${todayStamp()}.json`);
      setMsg({ ok: true, text: 'Backup file downloaded. Copy it to your USB flash drive.' });
    } catch {
      setMsg({ ok: false, text: 'The backup could not be made.' });
    } finally {
      setBusy(false);
    }
  }

  async function restore(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!confirm('Restoring REPLACES all templates, residents and logs on this computer with the backup.\n\nContinue?')) return;
    setBusy(true);
    try {
      const r = await restoreVault(file);
      setMsg({ ok: true, text: `Restored ${r.templates} templates, ${r.residents} ${r.residents === 1 ? 'person' : 'people'} and ${r.logs} issued documents.` });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Restore failed. Nothing was changed.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-navy-900">Today — {longDate(new Date())}</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={FileCheck2} label="Documents issued today" value={String(today.length)} />
        <Stat icon={Gift} label="Free certifications (₱0)" value={String(free)} />
        <Stat icon={Receipt} label="Paid documents" value={String(today.length - free)} />
        <Stat icon={Banknote} label="Total fees collected" value={peso(total)} />
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-navy-900">Today’s issuance log</h2>
          <button
            type="button"
            disabled={today.length === 0}
            onClick={() => downloadBlob(new Blob([logsToCsv(today)], { type: 'text/csv;charset=utf-8' }), `SK-issuance-log-${todayStamp()}.csv`)}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-4 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <FileSpreadsheet className="size-5" aria-hidden /> Export CSV
          </button>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-slate-600">
              <tr>
                <th className="py-2 pr-3">Control No.</th>
                <th className="pr-3">Time</th>
                <th className="pr-3">Name</th>
                <th className="pr-3">Document</th>
                <th className="pr-3">Fee</th>
                <th><span className="sr-only">Reprint</span></th>
              </tr>
            </thead>
            <tbody>
              {today.map((l) => (
                <tr key={l.id} className="border-t border-slate-100">
                  <td className="py-2 pr-3 font-mono tabular-nums">{l.controlNo}</td>
                  <td className="pr-3 tabular-nums">{l.issuedAt.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}</td>
                  <td className="pr-3">{l.residentName}</td>
                  <td className="pr-3">{l.templateTitle}</td>
                  <td className="pr-3 tabular-nums">{l.feePaid ? peso(l.feePaid) : 'Free'}</td>
                  <td>
                    <button type="button" aria-label={`Reprint ${l.controlNo}`} onClick={() => printPdf(l.issuedPdfBlob)} className="grid size-11 place-items-center rounded-lg text-navy-800 hover:bg-slate-100">
                      <Printer className="size-5" aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {today.length === 0 && <p className="py-4 text-slate-600">Nothing issued yet today.</p>}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-navy-900">USB backup</h2>
        <p className="mt-1 text-slate-600">Save everything (templates, people, issued documents) to one file. Use it to move to another computer or to recover after a problem.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={backup} disabled={busy} className="flex min-h-12 items-center gap-2 rounded-xl bg-navy-900 px-5 font-bold text-white hover:bg-navy-800 disabled:opacity-60">
            <HardDriveDownload className="size-5" aria-hidden /> Export Full Vault
          </button>
          <label className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl px-5 font-bold text-navy-900 ring-2 ring-navy-900 hover:bg-navy-50 ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            <HardDriveUpload className="size-5" aria-hidden /> Restore Vault
            <input type="file" accept="application/json,.json" className="sr-only" onChange={restore} />
          </label>
        </div>
        <p role="status" aria-live="polite" className={`mt-3 font-medium ${msg?.ok ? 'text-emerald-700' : 'text-red-700'}`}>
          {msg?.text}
        </p>
        <p className="mt-1 flex items-center gap-2 text-slate-600">
          <Printer className="size-4" aria-hidden /> Tip: make a backup every day at 5:00 PM before closing.
        </p>
      </section>

      <OfficeSettings />
    </div>
  );
}

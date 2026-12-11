import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, Eraser, FileText, FileUp, Lock, Save, Trash2, Upload } from 'lucide-react';
import { db, CATEGORIES, FIELD_LABELS, type Category, type FieldKey, type Template, type TemplateField } from '../db/database';
import { inspectPdf, screenToPdf } from '../utils/pdfEngine';
import { downloadBlob, peso } from '../utils/format';
import PdfPageCanvas from '../components/PdfPageCanvas';
import { card, chip, inputClass } from '../components/ui';

const KEYS = Object.keys(FIELD_LABELS) as FieldKey[];
const SAMPLE: Record<FieldKey, string> = {
  fullName: 'JUAN M. DELA CRUZ',
  address: 'Purok 2, Barangay San Teodoro, Mabini, Batangas',
  age: '21',
  birthdate: 'March 14, 2005',
  civilStatus: 'Single',
  purpose: 'Educational / Scholarship Assistance',
  dateIssued: 'December 11, 2026',
  controlNo: 'SK-ST-2026-0001',
};

function UploadCard({ onAdded }: { onAdded: (id: number) => void }) {
  const [file, setFile] = useState<File>();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Category>('Other');
  const [fee, setFee] = useState(0);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  function pick(f: File | undefined) {
    setMsg('');
    if (!f) return;
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return setMsg('That file is not a PDF. Please choose a .pdf file.');
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.pdf$/i, ''));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    if (!file) return setMsg('Choose a PDF file first.');
    if (!title.trim()) return setMsg('Give the document a title.');
    setBusy(true);
    try {
      const { pageCount } = await inspectPdf(file);
      const id = await db.templates.add({
        title: title.trim(),
        category,
        defaultFee: Number.isFinite(fee) && fee >= 0 ? fee : 0,
        pdfBlob: file.slice(0, file.size, 'application/pdf'),
        pageCount,
        fields: [],
        createdAt: new Date(),
      });
      setFile(undefined);
      setTitle('');
      setFee(0);
      (e.target as HTMLFormElement).reset();
      onAdded(id);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={card}>
      <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
        <Upload className="size-5" aria-hidden /> Add a PDF from this computer
      </h2>
      <label
        onDragEnter={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()} // required, or the browser opens the PDF instead of dropping it here
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={`mt-3 flex min-h-36 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-4 text-center transition-colors focus-within:ring-2 focus-within:ring-emerald-600 ${
          isDragging ? 'border-emerald-600 bg-emerald-50' : 'border-slate-300 bg-slate-50 hover:border-navy-700'
        }`}
      >
        <FileUp className={`size-9 ${isDragging ? 'text-emerald-700' : 'text-navy-800'}`} aria-hidden />
        {file ? (
          <span className="font-semibold break-all text-slate-900">{file.name}</span>
        ) : (
          <span className="font-semibold text-slate-900">{isDragging ? 'Drop the PDF here' : 'Drag a PDF here'}</span>
        )}
        <span className="text-slate-600">{file ? 'Click or drop to choose a different file' : 'or click to browse this computer'}</span>
        <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <label className="mt-3 block">
        <span className="font-medium text-slate-700">Title</span>
        <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Certificate of Residency" />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label>
          <span className="font-medium text-slate-700">Category</span>
          <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="font-medium text-slate-700">Default fee (₱)</span>
          <input className={inputClass} type="number" min={0} value={Number.isFinite(fee) ? fee : ''} onChange={(e) => setFee(e.target.valueAsNumber)} />
        </label>
      </div>
      <button disabled={busy} className="mt-4 min-h-12 w-full rounded-xl bg-emerald-600 font-bold text-white hover:bg-emerald-700 disabled:opacity-60">
        {busy ? 'Saving…' : 'Save to Vault'}
      </button>
      {msg && <p role="alert" className="mt-2 text-red-700">{msg}</p>}
    </form>
  );
}

function Mapper({ template }: { template: Template }) {
  // Keep the first Blob: live queries hand back a fresh copy after every field save, which would reload pdf.js each click
  const [blob] = useState(template.pdfBlob);
  const [page, setPage] = useState(0);
  const [active, setActive] = useState<FieldKey | 'patch'>('fullName');
  const [fontSize, setFontSize] = useState(12);
  const [size, setSize] = useState<{ width: number; height: number }>();
  const [title, setTitle] = useState(template.title);
  const [category, setCategory] = useState(template.category);
  const [fee, setFee] = useState(template.defaultFee);
  const [saved, setSaved] = useState('');
  const fields = template.fields;
  const dataFields = fields.filter((f) => f.key !== 'patch');
  const patches = fields.filter((f) => f.key === 'patch');

  const saveFields = (next: TemplateField[]) => db.templates.update(template.id, { fields: next });

  function place(e: React.MouseEvent<HTMLDivElement>) {
    if (!size) return;
    const r = e.currentTarget.getBoundingClientRect();
    const { x, y } = screenToPdf(e.clientX - r.left, e.clientY - r.top, r.width, r.height, size.width, size.height);
    if (active === 'patch') {
      // Click on the old text: the box starts just left of the click and is centred on it vertically
      const width = 160, height = Math.max(14, Math.round(fontSize * 1.5));
      saveFields([...fields, { id: crypto.randomUUID(), key: 'patch', label: `Whiteout ${patches.length + 1}`, page, x: x - 2, y: y - 2 - height / 2, fontSize, width, height, text: '' }]);
      return;
    }
    const existing = fields.find((f) => f.key === active);
    saveFields(
      existing
        ? fields.map((f) => (f.key === active ? { ...f, page, x, y, fontSize } : f))
        : [...fields, { id: crypto.randomUUID(), key: active, label: FIELD_LABELS[active], page, x, y, fontSize }],
    );
    const nextUnplaced = KEYS.find((k) => k !== active && !fields.some((f) => f.key === k));
    if (!existing && nextUnplaced) setActive(nextUnplaced);
  }

  const update = (id: string, p: Partial<TemplateField>) => saveFields(fields.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const removeField = (id: string) => saveFields(fields.filter((x) => x.id !== id));
  const num = (f: TemplateField, k: 'x' | 'y' | 'fontSize' | 'width' | 'height', label: string) => (
    <td key={k}>
      <input
        aria-label={`${f.label} ${label}`}
        className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 tabular-nums"
        type="number"
        min={k === 'x' || k === 'y' ? undefined : 1}
        value={f[k] ?? 0}
        onChange={(e) => Number.isFinite(e.target.valueAsNumber) && update(f.id, { [k]: e.target.valueAsNumber })}
      />
    </td>
  );

  async function saveDetails() {
    if (!title.trim()) return setSaved('Title cannot be empty.');
    await db.templates.update(template.id, { title: title.trim(), category, defaultFee: Number.isFinite(fee) && fee >= 0 ? fee : 0 });
    setSaved('Saved.');
  }

  async function remove() {
    if (!confirm(`Delete “${template.title}” from the vault?\nDocuments already issued keep their own saved copy.`)) return;
    await db.templates.delete(template.id);
  }

  return (
    <div className="space-y-5">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 font-medium text-amber-900 ring-1 ring-amber-200">
            <Lock className="size-4" aria-hidden /> Master file locked — the original PDF is never changed
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => downloadBlob(blob, `${template.title}.pdf`)} className="flex min-h-11 items-center gap-2 rounded-lg px-3 font-medium text-navy-800 ring-1 ring-slate-300 hover:bg-slate-50">
              <Download className="size-5" aria-hidden /> Original
            </button>
            <button type="button" onClick={remove} className="flex min-h-11 items-center gap-2 rounded-lg px-3 font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-50">
              <Trash2 className="size-5" aria-hidden /> Delete
            </button>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_11rem_8rem_auto] sm:items-end">
          <label>
            <span className="font-medium text-slate-700">Title</span>
            <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            <span className="font-medium text-slate-700">Category</span>
            <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="font-medium text-slate-700">Fee (₱)</span>
            <input className={inputClass} type="number" min={0} value={Number.isFinite(fee) ? fee : ''} onChange={(e) => setFee(e.target.valueAsNumber)} />
          </label>
          <button type="button" onClick={saveDetails} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 font-semibold text-white hover:bg-navy-800">
            <Save className="size-5" aria-hidden /> Save
          </button>
        </div>
        {saved && <p role="status" className="mt-2 text-emerald-700">{saved}</p>}
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-navy-900">Place the fields</h2>
        <p className="mt-1 text-slate-600">1. Pick a field below. 2. Click the blank line on the page where it should be printed.</p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Field to place">
          {KEYS.map((k) => (
            <button key={k} type="button" className={chip(active === k)} aria-pressed={active === k} onClick={() => setActive(k)}>
              {FIELD_LABELS[k]} {fields.some((f) => f.key === k) && '✓'}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={active === 'patch'}
            onClick={() => setActive('patch')}
            className={`${chip(active === 'patch')} flex items-center gap-1.5 ${active === 'patch' ? '' : 'ring-1 ring-amber-300'}`}
          >
            <Eraser className="size-5" aria-hidden /> Whiteout patch
          </button>
        </div>
        {active === 'patch' && (
          <p className="mt-2 rounded-lg bg-amber-50 p-3 text-amber-900">
            Click on old text (an outdated name or date) to cover it with a white box. Then set its size and the new text in the
            “Whiteout patches” list below. Every click adds another patch.
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">
            <span className="font-medium whitespace-nowrap text-slate-700">Text size</span>
            <input className={`${inputClass} mt-0 w-24`} type="number" min={6} max={36} value={fontSize} onChange={(e) => setFontSize(e.target.valueAsNumber || 12)} />
          </label>
          {template.pageCount > 1 && (
            <label className="flex items-center gap-2">
              <span className="font-medium text-slate-700">Page</span>
              <select className={`${inputClass} mt-0 w-28`} value={page} onChange={(e) => setPage(Number(e.target.value))}>
                {Array.from({ length: template.pageCount }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1} of {template.pageCount}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="mt-4">
          <PdfPageCanvas blob={blob} pageIndex={page} onPageSize={setSize} onPageClick={place}>
            {size &&
              patches
                .filter((f) => f.page === page)
                .map((f) => (
                  <span
                    key={f.id}
                    title={f.label}
                    className="pointer-events-none absolute flex items-center overflow-hidden bg-white font-bold whitespace-nowrap text-black outline-2 outline-amber-500 outline-dashed"
                    style={{
                      left: `${(f.x / size.width) * 100}%`,
                      bottom: `${(f.y / size.height) * 100}%`,
                      width: `${((f.width ?? 0) / size.width) * 100}%`,
                      height: `${((f.height ?? 0) / size.height) * 100}%`,
                      fontSize: `${(f.fontSize / size.width) * 100}cqw`,
                      paddingLeft: `${(3 / size.width) * 100}cqw`,
                    }}
                  >
                    {f.text}
                  </span>
                ))}
            {size &&
              dataFields
                .filter((f) => f.page === page)
                .map((f) => (
                  <span
                    key={f.id}
                    className={`pointer-events-none absolute leading-none font-bold whitespace-nowrap ${f.key === active ? 'bg-emerald-200/80 text-emerald-900' : 'bg-sky-100/70 text-navy-900'}`}
                    style={{ left: `${(f.x / size.width) * 100}%`, bottom: `${(f.y / size.height) * 100}%`, fontSize: `${(f.fontSize / size.width) * 100}cqw` }}
                  >
                    {SAMPLE[f.key as FieldKey]}
                  </span>
                ))}
          </PdfPageCanvas>
        </div>

        {patches.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <h3 className="flex items-center gap-2 font-bold text-navy-900">
              <Eraser className="size-5" aria-hidden /> Whiteout patches
            </h3>
            <table className="mt-1 w-full text-left">
              <caption className="sr-only">Whiteout patches: size, position and replacement text</caption>
              <thead className="text-slate-600">
                <tr>
                  <th className="py-2">Patch</th>
                  <th>Page</th>
                  <th>Width</th>
                  <th>Height</th>
                  <th>New text (optional)</th>
                  <th>Text size</th>
                  <th>X</th>
                  <th>Y</th>
                  <th><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {patches.map((f) => (
                  <tr key={f.id} className="border-t border-slate-100">
                    <td className="py-2 pr-2 font-medium whitespace-nowrap">{f.label}</td>
                    <td>{f.page + 1}</td>
                    {num(f, 'width', 'width')}
                    {num(f, 'height', 'height')}
                    <td className="pr-2">
                      {/* saved on blur: writing IndexedDB on every keystroke would fight the cursor */}
                      <input
                        aria-label={`${f.label} new text`}
                        className="w-full min-w-44 rounded-lg border border-slate-300 px-2 py-1.5"
                        defaultValue={f.text ?? ''}
                        placeholder="Leave empty to only white out"
                        onBlur={(e) => e.target.value !== (f.text ?? '') && update(f.id, { text: e.target.value })}
                      />
                    </td>
                    {num(f, 'fontSize', 'text size')}
                    {num(f, 'x', 'X')}
                    {num(f, 'y', 'Y')}
                    <td>
                      <button type="button" aria-label={`Remove ${f.label}`} onClick={() => removeField(f.id)} className="grid size-11 place-items-center rounded-lg text-red-700 hover:bg-red-50">
                        <Trash2 className="size-5" aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {dataFields.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left">
              <caption className="sr-only">Placed fields — fine-tune with the keyboard</caption>
              <thead className="text-slate-600">
                <tr>
                  <th className="py-2">Field</th>
                  <th>Page</th>
                  <th>Across (X)</th>
                  <th>Up (Y)</th>
                  <th>Size</th>
                  <th><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {dataFields.map((f) => (
                  <tr key={f.id} className="border-t border-slate-100">
                    <td className="py-2 font-medium">{f.label}</td>
                    <td>{f.page + 1}</td>
                    {num(f, 'x', 'X')}
                    {num(f, 'y', 'Y')}
                    {num(f, 'fontSize', 'text size')}
                    <td>
                      <button type="button" aria-label={`Remove ${f.label}`} onClick={() => removeField(f.id)} className="grid size-11 place-items-center rounded-lg text-red-700 hover:bg-red-50">
                        <Trash2 className="size-5" aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function TemplateVault() {
  const templates = useLiveQuery(() => db.templates.orderBy('title').toArray()) ?? [];
  const [selectedId, setSelectedId] = useState<number>();
  const selected = templates.find((t) => t.id === selectedId) ?? templates[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <div className="space-y-5">
        <UploadCard onAdded={setSelectedId} />
        <section className={card} aria-label="Templates in the vault">
          <h2 className="text-lg font-bold text-navy-900">Vault ({templates.length})</h2>
          <ul className="mt-3 space-y-2">
            {templates.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  aria-pressed={t.id === selected?.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`flex min-h-14 w-full items-center gap-3 rounded-xl p-3 text-left ring-2 ${t.id === selected?.id ? 'bg-emerald-50 ring-emerald-600' : 'bg-slate-50 ring-transparent hover:ring-slate-300'}`}
                >
                  <FileText className="size-5 shrink-0 text-navy-800" aria-hidden />
                  <span>
                    <span className="block font-semibold">{t.title}</span>
                    <span className="text-slate-600">
                      {t.category} · {t.defaultFee ? peso(t.defaultFee) : 'Free'} · {t.fields.length} fields
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {selected ? <Mapper key={selected.id} template={selected} /> : <p className={card}>The vault is empty. Add a PDF to begin.</p>}
    </div>
  );
}

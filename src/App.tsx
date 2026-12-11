import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FilePen, FolderLock, HardDriveDownload, ShieldCheck, Users } from 'lucide-react';
import { getSettings, DEFAULT_SETTINGS } from './db/database';
import IssueDesk from './pages/IssueDesk';
import TemplateVault from './pages/TemplateVault';
import Directory from './pages/Directory';
import DailyLog from './pages/DailyLog';

const TABS = [
  { id: 'desk', label: 'Issue Document', icon: FilePen, page: IssueDesk },
  { id: 'vault', label: 'PDF Template Vault', icon: FolderLock, page: TemplateVault },
  { id: 'people', label: 'Residents & KK Directory', icon: Users, page: Directory },
  { id: 'log', label: 'Daily Log & USB Backup', icon: HardDriveDownload, page: DailyLog },
] as const;
type TabId = (typeof TABS)[number]['id'];

const fromHash = (): TabId => TABS.find((t) => `#${t.id}` === location.hash)?.id ?? 'desk';

export default function App() {
  const settings = useLiveQuery(getSettings) ?? DEFAULT_SETTINGS;
  const [tab, setTab] = useState<TabId>(fromHash);
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    const onHash = () => setTab(fromHash());
    window.addEventListener('hashchange', onHash);
    navigator.serviceWorker?.ready.then(() => setOfflineReady(true));

    // A file dropped outside the upload box would make the browser open it and leave the app.
    // React runs the dropzone's handlers first (they call preventDefault), so only unhandled file drags are blocked here.
    const blockStrayFileDrop = (e: DragEvent) => {
      if (e.defaultPrevented || !e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (e.type === 'dragover') e.dataTransfer.dropEffect = 'none'; // "not allowed" cursor outside the dropzone
    };
    window.addEventListener('dragover', blockStrayFileDrop);
    window.addEventListener('drop', blockStrayFileDrop);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('dragover', blockStrayFileDrop);
      window.removeEventListener('drop', blockStrayFileDrop);
    };
  }, []);

  const Page = TABS.find((t) => t.id === tab)!.page;
  const brgy = settings.barangay.replace(/^Barangay\s+/i, 'Brgy. ');

  return (
    <div className="min-h-dvh">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">SK {brgy} — Express Desk</h1>
            <p className="text-navy-100">{settings.municipality}</p>
          </div>
          <p role="status" className="flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1.5 font-medium text-emerald-200 ring-1 ring-emerald-400/40">
            <ShieldCheck className="size-5" aria-hidden />
            {offlineReady ? 'Offline Ready — Local Vault Active' : 'Local Vault Active'}
          </p>
        </div>
        <nav className="mx-auto grid max-w-7xl grid-cols-2 gap-1 px-4 sm:grid-cols-4" aria-label="Main">
          {TABS.map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={tab === id ? 'page' : undefined}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-t-xl px-3 text-center font-semibold ${
                tab === id ? 'bg-slate-50 text-navy-900' : 'text-navy-100 hover:bg-navy-800'
              }`}
            >
              <Icon className="size-5 shrink-0" aria-hidden /> {label}
            </a>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Page />
      </main>
    </div>
  );
}

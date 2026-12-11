# SK Express Desk & PDF Template Vault

An offline-first document desk for the **Office of the Sangguniang Kabataan — Barangay San Teodoro, Mabini, Batangas**.
Clerks issue certificates in three steps, with no internet connection:

1. **Choose the document** (Certificate of Indigency, Barangay Clearance, Notary Endorsement, Certificate of KK Membership, or any uploaded PDF)
2. **Choose the person** (search saved residents / KK youth, or add a new one)
3. **Pick the purpose** → **Save & Print**

Each document gets a sequential control number (`SK-ST-2026-0001`, `0002`, …) and is saved for one-click reprints.

## Features
- **Works fully offline** after the first visit (installable PWA, everything stored in the browser's IndexedDB)
- **PDF Template Vault:** upload your own PDF forms and click on the blank lines to place fields. Original files stay locked and are never changed.
- **Residents & KK Directory:** automatic KK Member (15–30) badge, plus each person's issued documents with Reprint
- **Daily Log:** today's totals, fees collected, CSV export for recordkeeping
- **USB Backup & Restore:** move the whole vault to another computer with one file

## Run it
Requires Node.js 20+.

```bash
npm install
npm run dev        # open http://localhost:5173
```

Other commands:

```bash
npm test           # unit tests
npm run build      # type-check + production build (with offline service worker)
npx vite preview   # serve the production build at http://localhost:4173
```

## Deploy (Vercel)
`vercel.json` is included (SPA fallback). Run `npx vercel`, or import the repo in Vercel with the default Vite settings.
Open the site once while online; after that it works without internet and can be installed from the browser menu.

## Tech
React 19 · Vite · TypeScript · Tailwind CSS 4 · Dexie (IndexedDB) · pdf-lib (stamping) · pdf.js (field mapper) · vite-plugin-pwa (Workbox) · lucide-react

## Project layout
```
src/db/database.ts        IndexedDB schema (templates, residents, issuedLogs, settings)
src/utils/pdfEngine.ts    stamping, coordinate conversion, printing
src/utils/seedTemplates.ts starter certificates for Brgy. San Teodoro
src/utils/backup.ts       USB backup/restore + CSV
src/pages/                the four tabs
src/components/           shared UI pieces
```

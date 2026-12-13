# Handoff — SK Express Desk & PDF Template Vault

_Last updated: 2026-12-13 · Status: v1.2 (drag-and-drop upload, whiteout patches, stray-drop guard), built, tested, pushed to GitHub, live on Vercel_

- **Live site (give this one to clerks):** https://sk-express-desk.vercel.app
- **This deployment (Vercel login required):** https://sk-express-desk-be4rh1hg3-billyammms-projects.vercel.app

`vercel.json` handles SPA routing and `sw.js` no-cache.

## What it is
An offline-first PWA so SK officers and clerks of **Barangay San Teodoro, Mabini, Batangas** can issue certificates in 3 steps with no internet:
choose a PDF template → pick or add a resident/KK youth → pick a purpose → **Save & Print**. The app stamps the details and a sequential control number (`SK-ST-2026-0001`…) onto the PDF and keeps a copy for 1-click reprints.

## Done and verified
| Feature | How it was verified |
|---|---|
| 4 starter templates generated on first launch (Indigency, Clearance ₱50, Notary Endorsement, KK Membership) | Browser: vault showed 4 templates with 8 fields each |
| Live stamped preview + Save & Print | Browser: issued `SK-ST-2026-0001`; log, new resident and counter (→2) all saved; print dialog triggered |
| Ñ/ñ in names print correctly; unsupported characters are dropped instead of crashing | Unit test + visual check |
| Click-to-place mapper (screen → PDF bottom-left coordinates) | Browser: clicked at (300, 359) pt → saved (300, 361) (+2 pt baseline lift by design) |
| Works with the network off after first load | Chrome network = Offline, hard reload → app and data load |
| USB backup Export → Restore round trip | Browser: 4 templates / 1 person / 1 log restored |
| CSV export (UTF-8 BOM for Excel, quotes escaped) | Unit test |
| PNG PWA icons `pwa-192x192.png` / `pwa-512x512.png` (rendered from `icon.svg`) in the manifest and precache | Built manifest lists both; browser fetch 200 and decodes at 192×192 / 512×512; service worker precaches them |
| Stamping on pages rotated 0°/90°/180°/270° lands upright at the clicked spot | Unit test: pdf.js independently reads back each stamped page's text position and direction |
| Drag-and-drop PDF upload (click-to-browse still works) | Browser: dragenter highlights the dropzone, the dropped PDF is accepted with title auto-filled, a `.txt` is rejected with a plain message, saving opens the mapper |
| A file dropped outside the upload box never navigates away (global `dragover`/`drop` guard in `App` (`src/App.tsx`); the dropzone's own handlers run first) | Build + tests; browser check below |
| Whiteout patches: white box + optional replacement text, adjustable width/height/X/Y | Browser: on a 90°-rotated "scanned" PDF the old SK Chairperson name was covered and the new name printed upright in the Issue Desk preview. Unit tests: patches draw before resident data; box and text land correctly at 0°/90°/180°/270° |
| `npm run build`: 0 TypeScript errors, 12 precache entries; `npm test`: 15/15 pass | CLI |

## Key decisions (and why)
- **Added a 4th table, `settings`** (not in the original spec) to hold the editable office identity and the control-number counter. It lives in the Daily Log tab under "Office settings".
- **Control-number safety:** the PDF is stamped with the expected number first. The transaction then checks that number is still next before saving, so a second open tab cannot produce duplicate numbers.
- **pdf.js canvas for the mapper, native `<iframe>` for the preview.** You can't get click coordinates from a browser PDF viewer, so the mapper renders the page to a canvas. The overlay text scales with `cqw` container units.
- **System fonts only:** no web fonts to download, so the offline UI looks identical.
- **Hash routing (`#desk`, `#vault`, `#people`, `#log`)** instead of a router library. `vercel.json` still adds the SPA fallback.
- `navigator.storage.persist()` is requested at startup so the browser is less likely to evict the vault.
- **Field coordinates are stored as the page is displayed.** The mapper's pdf.js viewport already applies `/Rotate`, so a clerk clicks on the upright page. `displayToPage()` in `pdfEngine.ts` converts back to the unrotated page (and the crop-box offset), and `stampPdf` rotates the text to match. Templates mapped before this change still work: for unrotated pages the conversion changes nothing.
- **Whiteout patches live in `template.fields`** as `key: 'patch'` with `width`, `height` and optional `text`, and use the same displayed-space coordinates as data fields. Old backups and templates need no migration. `stampPdf` draws all patches first, so a white box can never hide resident data. Patch text is saved when the input loses focus, not on every keystroke, so IndexedDB writes don't fight the cursor.
- **Icons use `purpose: 'any'`, not `maskable`.** The icon has rounded corners and transparent edges, so Android's mask would crop it badly. Add a full-bleed maskable PNG if Android home-screen polish matters.

## Known gaps / risks
1. **Browser storage is the only copy.** Clearing site data wipes the vault. The daily USB backup is the safety net, so tell clerks to do it every day.
2. ~~The install prompt itself was not seen.~~ **Completed 2026-12-13:** install prompt on the live site confirmed by the project owner.
3. **Scanned PDFs are images:** stamping writes over the scan, so place fields on blank space. There's no OCR or form-field detection.
3a. **A whiteout only covers text visually; it does not redact it.** On a PDF that contains real text (not a scan), the old words are still in the file and can be selected or copied. It's fine for outdated names and dates, but not for hiding private information.
4. **Directory list is capped at 200 rows** (`LIMIT` in `Directory.tsx`, marked `shortcut:`). Add virtualization if it grows past a few thousand.
5. Changing the barangay/municipality in Settings does **not** regenerate the starter PDFs (their headers are fixed text). It only changes the stamped address.
6. Printing uses a hidden iframe + `contentWindow.print()`. If that's blocked, it falls back to opening a new tab. Tested in Chrome only.
7. The JS bundle is ~1.2 MB (pdf.js). Vite warns about chunk size; this is harmless because everything is precached.
8. The graphify health check flags 1 dangling edge and a dozen collapsed duplicate edges. These are normal for repeated calls between the same functions, and lookups work.

## Folder structure audit (2026-12-13)
- **Completed:** audit against `project-structure.md`; deleted the stray `src/graphify-out/` cache and removed the duplicate `.vercel` line in `.gitignore`. No source files moved.
- **Status & decisions:** found 0 High, 1 Medium, 3 Low; the Medium and one Low are fixed. The `pages/components/utils/db` layout stays as is.
- **Next steps (deferred for later):** split `src/utils/core.test.ts` per module; move `downloadBlob` out of `format.ts`.

## Suggested next steps
- An SK seal/logo option on the starter templates.
- Signatory name (SK Chairperson) in Settings, stamped automatically.
- Optional: a monthly report (counts per template / per purok) from `issuedLogs`.

## How to resume
1. `npm install && npm run dev` → http://localhost:5173
2. Read `CLAUDE.md` (map + rules). Use `graphify def/callers/query` to locate code.
3. After code changes: `npm test && npm run build`, then `/graphify . --update`, then update this file.

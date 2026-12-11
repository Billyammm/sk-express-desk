# SK Express Desk — Claude instructions

Offline-first React + Vite + TypeScript PWA for the SK office of Brgy. San Teodoro, Mabini, Batangas.
Read `HANDOFF.md` first: current state, decisions, known gaps, next steps.

## Finding code: use the graph before grepping
A graphify knowledge graph of the app (`src/` code, config, and these docs; `.claude/skills/` excluded via `.graphifyignore`) lives in `graphify-out/` (graph.json, GRAPH_REPORT.md, graph.html). Doc rules link to the functions they name.
Interpreter path is in `graphify-out/.graphify_python`; the CLI sits next to it (`graphify.exe`).

- `graphify def NAME` — where a symbol is defined (e.g. `graphify def stampPdf`)
- `graphify callers NAME` / `graphify callees NAME` — who calls it / what it calls
- `graphify importers FILE` — files that import a module
- `graphify outline FILE` — symbols + line numbers of one file
- `graphify query "<question>"` — broad "how does X work across files"
- `graphify-out/GRAPH_REPORT.md` — communities (feature areas), god nodes, bridges

After changing code or docs, refresh the graph: `/graphify . --update`.

## Map (feature area → files)
| Area | Files |
|---|---|
| IndexedDB schema, types, settings, control-number format | `src/db/database.ts` |
| PDF stamping, click→PDF coords, print | `src/utils/pdfEngine.ts` |
| First-run starter certificates | `src/utils/seedTemplates.ts` |
| USB backup/restore JSON, CSV export | `src/utils/backup.ts` |
| Age/KK/peso/date helpers | `src/utils/format.ts` |
| Tab 1 Issue Document (3 steps + live preview + Save & Print) | `src/pages/IssueDesk.tsx` |
| Tab 2 PDF Template Vault: drag-and-drop upload, click-to-place mapper, whiteout patches | `src/pages/TemplateVault.tsx`, `src/components/PdfPageCanvas.tsx` |
| Tab 3 Residents & KK Directory + reprint drawer | `src/pages/Directory.tsx` |
| Tab 4 Daily Log, CSV, USB backup, office settings | `src/pages/DailyLog.tsx` |
| Shell, tabs (hash routing), offline badge | `src/App.tsx`, `src/main.tsx` |
| Shared styles | `src/components/ui.ts`, `src/index.css` (navy theme tokens) |

## Rules that must hold
- Master PDFs (`templates.pdfBlob`) are never modified: stamping copies them (`stampPdf`). No UI replaces a master file. Whiteout patches are applied at stamp time, never baked into the master.
- `fields` mixes data fields and whiteout patches (`key: 'patch'`); `stampPdf` draws patches first. Anything iterating `fields` must handle `'patch'` (it has no value in `StampValues`).
- Control numbers: the number printed on the PDF is checked and consumed inside one Dexie transaction in `saveAndPrint`. Never skip or reuse numbers.
- Never `await` non-Dexie work (pdf-lib, fetch) inside `db.transaction(...)`: it auto-commits. Build PDFs first, then open the transaction.
- Field coordinates are PDF points from the bottom-left of the page AS DISPLAYED (pdf.js applies `/Rotate` in the mapper); `stampPdf` converts them with `displayToPage()`. Page index is 0-based.
- Plain-language UI text for non-technical clerks; 16px+ text, 44px+ touch targets, visible focus.
- Revoke every `URL.createObjectURL` (use `useObjectUrl` or the `printPdf` helper).

## Commands
`npm run dev` · `npm test` · `npm run build` (tsc + vite + service worker) · `npx vite preview`

## Project skills
`.claude/skills/` holds the user's design/docs skills (ui-ux-pro-max, ui-styling, design-system, brand, pdf, capstone-docs, doc-coauthoring, slides, design, banner-design). Use ui-ux-pro-max for UI changes.

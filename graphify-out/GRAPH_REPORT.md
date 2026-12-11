# Graph Report - project1  (2026-12-11)

## Corpus Check
- 7 files · ~11,924 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 224 nodes · 499 edges · 22 communities (9 shown, 13 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.84)
- Token cost: 67,414 input · 0 output

## Community Hubs (Navigation)
- Data Model & PDF Engine
- Shared Components & URL Hygiene
- Runtime Dependencies & Upload
- Dev Toolchain
- Project Rules & Overview
- Daily Log & Backup
- TypeScript Config
- Control-Number Safety
- Template Field Mapper
- Offline PWA Decisions
- Vercel Config
- Accessibility & Skills
- Next Steps
- Starter Templates
- App Shell HTML
- Daily Log Feature
- Offline PWA Feature
- Template Vault Feature
- Directory Feature
- Backup Feature
- Vercel Deployment

## God Nodes (most connected - your core abstractions)
1. `IssueDesk()` - 16 edges
2. `stampPdf()` - 15 edges
3. `DailyLog()` - 14 edges
4. `SK Express Desk & PDF Template Vault` - 14 edges
5. `ageFrom()` - 12 edges
6. `compilerOptions` - 12 edges
7. `printPdf()` - 11 edges
8. `ResidentForm()` - 10 edges
9. `saveAndPrint()` - 10 edges
10. `react` - 10 edges

## Surprising Connections (you probably didn't know these)
- `Printing via hidden iframe, new-tab fallback` --references--> `printPdf()`  [INFERRED]
  HANDOFF.md → src/utils/pdfEngine.ts
- `Rule: control number checked and consumed in one Dexie transaction` --references--> `saveAndPrint()`  [INFERRED]
  CLAUDE.md → src/pages/IssueDesk.tsx
- `Rule: revoke every URL.createObjectURL (useObjectUrl / printPdf)` --references--> `printPdf()`  [INFERRED]
  CLAUDE.md → src/utils/pdfEngine.ts
- `SK Express Desk (offline-first PWA)` --references--> `saveAndPrint()`  [EXTRACTED]
  CLAUDE.md → src/pages/IssueDesk.tsx
- `SK Express Desk (offline-first PWA)` --references--> `useObjectUrl()`  [EXTRACTED]
  CLAUDE.md → src/components/useObjectUrl.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Control-number integrity flow** — claude_rule_control_number, claude_rule_no_await_in_transaction, handoff_control_number_safety, handoff_settings_table, src_pages_issuedesk_issuedesk_saveandprint [INFERRED 0.85]
- **Stamp-time rendering rules (copy master, patches first, displayed coords)** — claude_rule_master_pdf_immutable, claude_rule_fields_patch, claude_rule_displayed_coordinates, handoff_whiteout_patches, handoff_displayed_coordinates, src_utils_pdfengine_stamppdf [INFERRED 0.85]

## Communities (22 total, 13 thin omitted)

### Community 0 - "Data Model & PDF Engine"
Cohesion: 0.11
Nodes (29): pdf-lib, CATEGORIES, Category, CIVIL_STATUSES, CivilStatus, db, DeskDB, FIELD_LABELS (+21 more)

### Community 1 - "Shared Components & URL Hygiene"
Cohesion: 0.16
Nodes (24): KKBadge(), EMPTY_PERSON, Props, ResidentForm(), card, chip(), inputClass, useObjectUrl() (+16 more)

### Community 2 - "Runtime Dependencies & Upload"
Cohesion: 0.09
Nodes (23): Drag-and-drop PDF upload + global drop guard, dependencies, dexie@^4.4.7, dexie-react-hooks@^4.4.0, lucide-react@^1.90.0, pdf-lib@^1.17.1, pdfjs-dist@^6.5.438, react@^19.3.1 (+15 more)

### Community 3 - "Dev Toolchain"
Cohesion: 0.12
Nodes (23): devDependencies, tailwindcss@^4.3.5, @tailwindcss/vite@^4.3.5, @types/react@^19.3.3, @types/react-dom@^19.3.0, typescript@^7.0.2, vite@^8.4.2, vite-plugin-pwa@^2.0.0 (+15 more)

### Community 4 - "Project Rules & Overview"
Cohesion: 0.12
Nodes (15): Feature area to file map, SK Express Desk (offline-first PWA), Directory list capped at 200 rows (LIMIT shortcut), Handoff: SK Express Desk & PDF Template Vault v1.1, How to resume (dev, test, build, graphify update), Known gaps / risks, Printing via hidden iframe, new-tab fallback, USB backup export/restore and CSV export (+7 more)

### Community 5 - "Daily Log & Backup"
Cohesion: 0.24
Nodes (13): DailyLog(), backup(), restore(), OfficeSettings(), Stat(), exportVault(), restoreVault(), birthdateLabel() (+5 more)

### Community 6 - "TypeScript Config"
Cohesion: 0.14
Nodes (13): compilerOptions, jsx, lib, module, moduleResolution, noEmit, noUnusedLocals, noUnusedParameters (+5 more)

### Community 7 - "Control-Number Safety"
Cohesion: 0.19
Nodes (9): scripts, build, dev, preview, test, Sequential Control Number (SK-ST-2026-0001), SK Express Desk & PDF Template Vault, Tech Stack (React 19, Vite, TS, Tailwind 4, Dexie, pdf-lib, pdf.js, vite-plugin-pwa) (+1 more)

### Community 8 - "Template Field Mapper"
Cohesion: 0.22
Nodes (10): Mapper(), num(), place(), removeField(), saveFields(), update(), TemplateVault(), UploadCard() (+2 more)

## Knowledge Gaps
- **14 isolated node(s):** `index.html app shell (#root, loads /src/main.tsx)`, `Daily Log with CSV Export`, `Offline-First Installable PWA (IndexedDB)`, `PDF Template Vault`, `Residents & KK Directory` (+9 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 69 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `SK Express Desk & PDF Template Vault` connect `Control-Number Safety` to `Data Model & PDF Engine`, `Runtime Dependencies & Upload`, `Dev Toolchain`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **What connects `index.html app shell (#root, loads /src/main.tsx)`, `Daily Log with CSV Export`, `Offline-First Installable PWA (IndexedDB)` to the rest of the system?**
  _14 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Data Model & PDF Engine` be split into smaller, more focused modules?**
  _Cohesion score 0.10810810810810811 - nodes in this community are weakly interconnected._
- **Why does `stampPdf()` connect `Project Rules & Overview` to `Data Model & PDF Engine`, `Shared Components & URL Hygiene`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `Runtime Dependencies & Upload` be split into smaller, more focused modules?**
  _Cohesion score 0.09113300492610837 - nodes in this community are weakly interconnected._
- **Why does `printPdf()` connect `Shared Components & URL Hygiene` to `Data Model & PDF Engine`, `Project Rules & Overview`, `Daily Log & Backup`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `Dev Toolchain` be split into smaller, more focused modules?**
  _Cohesion score 0.12 - nodes in this community are weakly interconnected._
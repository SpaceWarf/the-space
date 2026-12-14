---
title: Print feature (print export)
description: Add a Print action to the Export dropdown on Library, Collection detail, and Ranking detail that opens the browser print dialog, plus a print stylesheet that hides all app chrome so only the item grid prints.
status: done
---

# 025_print-feature - print the item grid, not the app

One job: a "Print" item in each surface's Export dropdown calls `window.print()`, and a new global print stylesheet hides every chrome element (header, filters panel, hero actions, view controls, tile overlays) so the browser print preview shows only the collection/ranking/library items.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/styles/_print.scss` (new), `src/main.scss`, `src/components/export-csv/` (new `printAction` helper + barrel), `src/features/library/components/LibraryHeader.tsx`, `src/pages/list-detail/components/ListDetailHeader.tsx`, `src/pages/ranking-detail/components/RankingDetailHeader.tsx`, `tests/printExport.test.tsx` (new)

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Print action helper: in the export-csv kit, a small `printAction()` (or `PRINT_MENU_ITEM` const) returning an `ExportMenuItem` (`fa-print` icon, label "Print", `onClick: () => window.print()`). No new component — `ExportMenu` already exists and 024 designed it for exactly this ("print export to follow").
2. Wire the three surfaces (one menu item each, not owner-gated, matching CSV semantics): `LibraryHeader`, `ListDetailHeader`, `RankingDetailHeader`.
3. Print stylesheet `src/styles/_print.scss`, imported from `main.scss`, one `@media print` block keyed on existing BEM block classes (no TSX changes for hiding):
   - Global chrome hidden: `.header`, skip link, toast container, `.export-menu`, any open `BaseModal` overlay.
   - Library page hidden: `.filters-panel` (shared FilterPanel chrome — also covers List Detail), `.library-header__actions`, `.library__view-controls`, `.library__watched-banner`, `.library__result-count`.
   - Detail heroes: hide `.detail-hero__backdrop`, `.detail-hero__scrim`, `.detail-hero__actions` (Add Item / Share / Export / Delete / back / edit) and the progress ring, but KEEP the minimal title line (decision: `.detail-hero__title` + `.detail-hero__stats` counts stay visible in print, so a saved PDF is identifiable).
   - Ranking page hidden: `.ranking-detail__cross-link` (SegmentedControl), panel headers, `.ranking-detail__unranked-section` (unranked items are not the ranking's order — matches CSV semantics), `.poster__actions` overlays and drag/reorder/delete controls on tiles.
   - Print layout: `@page` margins, force light background + dark text over the dark theme (`print-color-adjust: exact` where posters/badges must keep color), `break-inside: avoid` on tiles, print-friendly grid column count.
4. Filters semantics (decided): printed rows = the rows on screen. Library print covers the whole filtered library — intended, no filter requirement. Collection respects active filters and sort, like CSV export; Ranking prints ranked items in rank order.
5. Tests: `tests/printExport.test.tsx` (jsdom) — stub `window.print`, assert the Print item renders in each surface's Export menu and clicking it calls print.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes (first line of check.md: `pass` or `fail: <why>`). A person clicks Print on Library, a Collection, and a Ranking in `npm run dev` and confirms the print preview shows only the item grid — no header, filters, hero actions, or tile overlays.
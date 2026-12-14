---
title: CSV Export
description: Export Library, Collection, and Ranking items to CSV with a user-chosen column set; rows respect the active filters. Page headers use an Export dropdown (print export to follow); collection and ranking cards offer Export CSV in their kebab menu.
status: done
---

# 024_csv-export - export items to CSV

One job: add an Export CSV action to the Library, Collection detail, and Ranking detail pages that downloads a CSV of the rows currently on screen, with a column picker.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (export reads `Item`, `ListItemMetadata`, `Ranking` shapes; no Firestore shape changes)
- Working (this task): `src/components/export-csv/` (new: `csv.ts`, `exportColumns.ts`, `ExportCsvModal.tsx`, `export-csv.scss`, `index.ts`), `src/pages/library/library.tsx`, `src/features/library/components/LibraryHeader.tsx`, `src/features/library/styles/library-header.scss`, `src/pages/list-detail/list-detail.tsx`, `src/pages/list-detail/components/ListDetailHeader.tsx`, `src/pages/ranking-detail/ranking-detail.tsx`, `src/pages/ranking-detail/components/RankingDetailHeader.tsx`, `src/features/lists/components/ListCard.tsx`, `src/features/rankings/components/RankingCard.tsx`, `tests/csvExport.test.tsx` (new), `tests/hubBrowseUx.test.tsx`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Shared export kit in `src/components/export-csv/` (shared components may be used anywhere; feature isolation is respected because pages wire it, features stay untouched except the library header trigger):
   - `csv.ts`: `ExportRow` (all-optional row shape every view is structurally assignable to), `ExportColumn` (`id`, `label`, `getValue`), `buildCsv` (RFC 4180 escaping, CRLF, null/undefined -> empty cell), `downloadCsvFile` (UTF-8 BOM + Blob + anchor download), `buildExportFilename` (dated, slugified entity name).
   - `exportColumns.ts`: the column catalogs. `ITEM_EXPORT_COLUMNS` (library + collection: Title, Type, Release date, Year, Rating, Genres, Runtime, Director / Creator, Production company, Season, Status, Watched date, Added date, TMDB ID) and `RANKING_EXPORT_COLUMNS` (Rank first, then the item columns that exist on ranking metadata; no Status/Watched/Added/Production-company because ranking rows never carry them).
   - `ExportCsvModal.tsx`: BaseModal-based picker; checkbox per column, Select all / Clear, row count, Export disabled when no columns or no rows; selection persisted per view via `usePersistedState`.
2. Wire the three views: Library page (rows = `useLibraryFilters` output, so active filters apply), Collection detail (same filter model -> active filters apply), Ranking detail (rows = ranked items in rank order; unranked items are not part of a ranking's order and are excluded). Export trigger lives in each page header (LibraryHeader gains an optional `onExport`; both DetailHero headers gain an `onExport` action). Export is available on shared collections/rankings too (not owner-gated).
3. Filters semantics: Library/Collection exports contain exactly the filtered + sorted rows the page shows (search, media type, length, download status, director, production company/country, rating, genres, decade/year, watched range, sort). Ranking export order = the ranking's own order.
4. Tests in `tests/csvExport.test.tsx` (jsdom, raw `createRoot` like `filterPanel.test.tsx`): CSV escaping, catalog value mapping, filename building, download wiring (stubbed `URL.createObjectURL`), modal column selection + disabled states.
5. Card-menu export (follow-up): `ListCard` and `RankingCard` each own an `isExportOpen` state, derive their export rows (collections: `enrichWithLibrary` over `list.items`; rankings: ranked items in order with 1-based ranks), and render their own `ExportCsvModal`, so the menu item works on every surface (hubs, home PinnedItems, AlmostCompletedCollections) with no prop-drilling. The menu item is not owner-gated and sits ahead of the destructive actions. Hub coverage lives in `tests/hubBrowseUx.test.tsx`.
6. Export dropdown (follow-up): `ExportMenu` (in the export-csv kit) is a generic dropdown trigger — an items array (`ExportMenuItem`: id, icon, label, onClick) makes adding a print export a one-line change per surface. The three page-level export buttons (LibraryHeader, ListDetailHeader, RankingDetailHeader) now render it; each passes its surface's trigger class so the trigger matches neighboring buttons. The card kebab menu keeps its direct "Export CSV" item.
7. Check: `npm run lint && npm test` passes; `npx tsc -b` clean.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes (first line of check.md: `pass` or `fail: <why>`). A person clicks Export CSV on Library, a Collection, and a Ranking in `npm run dev` and confirms the downloaded file opens with the chosen columns and only the filtered rows.
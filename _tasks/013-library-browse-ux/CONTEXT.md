---
title: Library browse UX batch
description: Add a result count, more group-by modes, and richer search to the Library page
status: backlog
---

# 013_library-browse-ux - browse the library, don't just filter it

One job: make the Library page easier to browse with a result count, additional group-by modes, and a search that matches more than titles.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (only if the task touches Firestore shapes)
- Working (this task): `src/pages/library/library.tsx`, `src/features/library/hooks/useLibraryGroups.ts`, `src/features/library/components/LibrarySections.tsx`, `src/components/view-controls/ViewControls.tsx`, `src/components/filters/SearchInput.tsx`, `src/features/library/hooks/useLibraryFilters.ts`, tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 012-library-filter-model (the filter-model refactor keeps the group-by and search changes from fighting positional-arg plumbing).

## Process

1. Result count: show "Showing X of Y items" above the library sections whenever any filter is active (Y = unfiltered library size). Keep it a plain text status region so screen readers announce updates.
2. More group-by modes: extend `GroupByMode` beyond `status | none` with genre, decade, and media type. Reuse the `useLibraryGroups` pattern for the new groupings; render each group with the existing `CollapsibleSection`. Keep the segmented control in `ViewControls` from overflowing on mobile — collapse extra modes into a menu if needed.
3. Richer search: match search text against title, genres, director/creator, and release year in addition to title. Keep it a case-insensitive substring/token match over client-side data; no new network calls. Document the matched fields in the search input's placeholder or a tooltip.
4. Persist the new group-by modes under the existing `space.library.groupBy` key; validate unknown/legacy values fall back to `status`.
5. Add or update tests under `tests/` for the new grouping modes, the search matching rules, and the count rendering. Run `npm test`.
6. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. No changes to the item data shape in Firestore.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: each group-by mode renders correct collapsible groups, search by genre and director finds items, and the count updates with filters. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
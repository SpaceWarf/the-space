---
title: Decade/year year filter
description: Replace the Library multi-select decade filter with a single-select decade dropdown (1900s–2020s) plus a year dropdown revealed by decade selection, across Library, list detail, and Discover.
status: done
---

# 002_decade-year-filter - decade dropdown, then year

One job: swap the multi-select `YearInterval` checkbox filter for a single-select decade dropdown (actual decades 1900–2020, no "Before 1940") with a secondary year dropdown that appears only while a decade is selected.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task):
  - `src/components/filters/` (types.ts, utils.ts, YearFilter.tsx, Filters.tsx, index.ts)
  - `src/pages/library/hooks/useLibraryFilterState.ts`, `src/pages/library/library.tsx`, `src/pages/library/components/LibraryFilters.tsx`
  - `src/pages/list-detail/hooks/useListDetailFilters.ts`, `src/pages/list-detail/list-detail.tsx`, `src/pages/list-detail/components/ListDetailFilters.tsx`
  - `src/features/library/hooks/useLibraryFilters.ts`, `src/features/library/utils/describeSavedFilter.ts`
  - `src/features/discover/` (constants.ts, components/DiscoverFilters.tsx, utils/clientFilter.ts), `src/state/discover.ts`
  - `src/services/tmdb.ts`
  - `src/state/saved-filter.ts`, `src/features/profile/components/LibraryStatsSection.tsx`
  - `tests/savedFilters.test.tsx`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Model: replace `YearInterval` with `decade: number | null` (start year, 1900–2020) + `year: number | null` (exact year inside the decade); URL params `decade`/`year` replace `years`.
2. UI: `YearFilter` becomes a single-select Decade dropdown plus a Year dropdown revealed while a decade is selected (mirror `RatingFilter`'s single-select pattern).
3. Wire Library, list detail, Discover, saved-filter snapshots, describe tooltip, profile decade-stats navigation, and test fixtures.
4. Checks: `npm run lint` and `npm test` from the workspace root. No `functions/` changes, so `npm --prefix functions test` is not required.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
---
title: Library filter model refactor
description: Collapse the Library and List Detail pages' scattered filter state into one typed filter model
status: active
---

# 012_library-filter-model - one filter model, fewer seams

One job: replace the Library and List Detail pages' positional filter plumbing with a single typed filter-state object shared by the URL, the saved-filter presets, and the filter panel.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (only if the task touches Firestore shapes)
- Working (this task): `src/hooks/useLibraryFilterState.ts`, `src/features/library/hooks/useLibraryFilters.ts`, `src/state/library-filter.ts`, `src/pages/list-detail/list-detail.tsx`, `src/pages/library/library.tsx`, `src/pages/library/components/LibraryFilters.tsx`, `src/components/filters/**`, `src/state/saved-filter.ts`, tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 011-library-filters-correctness (its URL-sync fixes should land first so the refactor builds on correct behavior).

## Process

1. Define one `LibraryFilterState` type covering search, mediaType, lengthIntervals, downloadStatus, director, productionCompany, productionCountry, rating, genres, decade, year, watched, sort, groupBy — the same fields as `SavedFilterSnapshot`, extended with the fields that are currently view-only (sort, groupBy) and the watched-date filter.
2. Refactor `useLibraryFilters` to accept that object instead of 13 positional arguments; update the call site in `src/pages/library/library.tsx` and remove the ~90 lines of prop threading it forces through the page.
3. Unify the filter hooks: `useLibraryFilterState` (pages) owns the model + URL/localStorage persistence; `useLibraryFilters` (features) becomes a pure derive function over the model. Keep feature isolation: the feature hook must not import from pages.
4. Absorb `src/pages/list-detail/hooks/useListDetailFilters.ts` — the List Detail page's fourth copy of the filter logic — into the same model so collections get the same URL sync, persistence, and (free) saved-filter presets as the Library.
5. Add the "Clear all filters" recovery affordance: when filters produce zero results, the empty state should offer a button that resets the filter model (reuses `handleResetFilters`).
6. Behavior must be unchanged for the user: same URL params, same persisted keys (`space.library.sort`, `space.library.groupBy`), same saved-filter presets applying correctly (including legacy presets missing sort/groupBy). Update or add tests under `tests/`. Run `npm test`.
7. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. No new filters and no UI redesign in this task.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Notes (implementation log)

- The model lives in `src/state/library-filter.ts` (field names match `SavedFilterSnapshot` one-for-one; Firestore shapes untouched). The shared hook lives in `src/hooks/useLibraryFilterState.ts`, parameterized by `{ items, defaultSort, sortStorageKey, groupByStorageKey, defaultGroupBy }`.
- `useListDetailFilters.ts` and the old `src/pages/library/hooks/useLibraryFilterState.ts` are deleted; both pages consume the shared hook.
- Micro-behavior unifications (List Detail now matches the Library): search query is trimmed on List Detail; the 60–90 length interval treats 90 minutes as inside it on both pages (the List Detail's `< 90` was the outlier); the List Detail URL writer now merges into existing params via the router (was a rebuild-from-scratch `replaceState` that dropped foreign params and blocked Back/Forward); List Detail now parses/writes the `watched` param.
- Both pages render a "Clear all filters" `EmptyState` when items exist but every item is filtered out (`hasActiveFilters` gate).
- Persistence keys unchanged: `space.library.sort`, `space.library.groupBy`, `space.collection.sort`, `space.collection.groupBy`. Legacy saved-filter presets (missing sort/groupBy/decade/year) still apply.
- Tests: `tests/libraryFilterModel.test.ts` covers the mappers (parse, round-trip, legacy snapshot, fetching→queued); the three existing filter test files were updated to the new hook shape.

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: apply several filters, save a preset, apply the preset, reload, navigate Back/Forward — filters match the URL at every step. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
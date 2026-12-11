---
title: Library filter correctness pass
description: Fix five correctness bugs in the Library page's filter state, URL sync, and duplicate-check logic
status: backlog
---

# 011_library-filters-correctness - five filter bugs, one pass

One job: make the Library page's filter state, URL sync, and list duplicate-checking correct without changing any visible behavior.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (only if the task touches Firestore shapes)
- Working (this task): `src/pages/library/hooks/useLibraryFilterState.ts`, `src/pages/library/library.tsx`, `src/pages/list-detail/list-detail.tsx`, `src/features/library/components/LibrarySections.tsx`, tests under `tests/` for the filter-state hook and `src/state/list.ts` helpers

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Fix: filter state ignores later URL changes. `useLibraryFilterState` reads filters from the URL only in `useState` initializers, so Back/Forward navigation (e.g. a stats-chart click-through landing on `/library`) changes the URL but not the UI. Sync state from the URL so navigation drives the view.
2. Fix: the URL-sync effect in `useLibraryFilterState` rebuilds `URLSearchParams` from scratch, silently dropping any param not in its known list. Merge into the existing params instead of replacing, so foreign/future params survive.
3. Fix: `handleAddToList` in `src/pages/library/library.tsx` contains the tmdbId+seasonNumber identity check twice (the inline block plus the "double-check safety net"). `listItemMatchesItem` from `src/state/list.ts` already exists and is used by `handleRemoveFromList`. Collapse to one shared helper.
4. Fix: `hasActiveFilters` omits `year` — in `useLibraryFilterState` and again as the inline computation in `src/pages/list-detail/list-detail.tsx`. A deep link like `?year=1994` filters results but shows no reset affordance. Include `year` in both.
5. Fix: stale comment in `src/features/library/components/LibrarySections.tsx` mentions a "comfortable or compact density" control that no longer exists. Remove or correct the comment.
6. Add or extend tests under `tests/` covering the URL-sync behaviors from steps 1-2 and the identity matching from step 3. Run `npm test`.
7. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. Do not restructure the filters; this task is correctness only.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
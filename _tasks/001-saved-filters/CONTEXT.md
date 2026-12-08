---
title: Saved library filters
description: Users can save the current Library filter panel state to a named list (Firestore) and re-apply it with one click.
status: done
---

# 001_saved-filters - save and re-apply library filters

One job: add a user-owned `saved_filters` collection so Library filter-panel states can be saved by name, listed as chips, applied with one click, and deleted.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (task touches Firestore shapes)
- Working (this task): `src/state/db.ts`, `src/state/saved-filter.ts` (new), `src/services/savedFilterService.ts` (new), `src/services/firestore.ts`, `src/contexts/DataContext.ts`, `src/contexts/DataProvider.tsx`, `src/features/library/hooks/useSavedFilters.ts` (new), `src/features/library/components/SavedFiltersBar.tsx` (new), `src/features/library/styles/saved-filters-bar.scss` (new), `src/features/library/index.ts`, `src/pages/library/hooks/useLibraryFilterState.ts`, `src/pages/library/library.tsx`, `tests/seerrCatalog.test.tsx`, `tests/savedFilters.test.tsx` (new), `_shared/data-model.md`, `eslint.config.js`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Data shape first (data-model rule): add `SavedFilter`/`SavedFilterSnapshot` types in `src/state/saved-filter.ts` and the `SAVED_FILTERS: "saved_filters"` key in `src/state/db.ts`. Snapshot covers the nine filter-panel controls plus the toolbar's sort and grouping controls (follow-up per user request; `sort`/`groupBy` are optional fields so presets saved before the extension still apply, leaving the current toolbar state untouched).
2. Service follows the type: `src/services/savedFilterService.ts` (subscribe/create/soft-delete, listService pattern) + `FirestoreService` facade delegation in `src/services/firestore.ts`.
3. Cache like other user data: `DataContext` gains `savedFilters`/`savedFiltersLoaded`; `DataProvider` runs a snapshot listener per authenticated user and includes it in the loading gate.
4. Library feature: `useSavedFilters` cache hook, `SavedFiltersBar` component (chips + save button + `NameFormModal`), styles, feature index exports.
5. Page wiring: `useLibraryFilterState` exposes `currentFilterSnapshot` + `applyFilterSnapshot` and owns the `groupBy` persisted state (moved out of `library.tsx` so the snapshot can capture it); `library.tsx` renders the bar and handles save/apply/delete with toasts.
6. Tests: extend the `seerrCatalog.test.tsx` FirestoreService mock with `subscribeToSavedFilters`; add `tests/savedFilters.test.tsx` for the bar (render, apply, delete, save gating), the DataProvider wiring, and the hook's snapshot capture/apply (including the legacy-preset fallback). Run `npm run lint` and `npm test` from the workspace root.
7. Drive-by required by the Check: `eslint.config.js` gained `argsIgnorePattern`/`varsIgnorePattern: "^_"` — four pre-existing `no-unused-vars` errors in `userService.ts` (intentionally-unused `_`-prefixed params) were failing `npm run lint` before this task; the config now honors the codebase's `_` convention. `_shared/data-model.md` gained the `saved_filters` row.
8. Hard limits: no `any`, no non-null assertions, feature isolation (bar lives in the library feature; shared `NameFormModal` used from anywhere), v2 SDK untouched (no functions changes).
9. Follow-up (uncommitted): the save button moved out of `SavedFiltersBar` into a new `SaveFiltersButton` component; save button + chips sit together in a left-anchored group (`.library__saved-filters-group`) inside the always-present view-controls row, with sort/group pushed right — one row total, so activating filters never shifts the page. The chips render only when presets exist. The save button is now always enabled (no filter gating): saving the default state or just a changed sort/grouping is a valid preset. The button label is "Save filters" with compact styling. Hovering a chip shows a native multi-line tooltip listing the snapshot's saved fields (`describeSavedFilter` in `src/features/library/utils/`; genre names resolved via a `genreNamesById` lookup built from `availableGenres` in `library.tsx`; the filters barrel now re-exports the label helpers). Chips no longer wrap: a hidden measurement row + ResizeObserver counts how many fit the row, and the overflow collapses into a "More" pill with a dropdown menu (apply/delete from it, closes on outside click/Escape). Overflow-detection bugfix: `.library__saved-filters-group` and `.saved-filters-bar` gained `flex: 1` (grow, basis 0) so the row's width is window-driven, not content-driven — previously the group was content-sized, so every chip collapsing into the pill shrank the group, shrinking the measured row width and collapsing even more chips (a feedback loop that could swallow all chips into the pill). Verified with a standalone repro page (`overflow-repro.html` in this folder): row width now stays constant regardless of chip count and tracks the window. A regression test (`tests/savedFilters.test.tsx`) pins the invariant: 9 presets on a 280px row → exactly 2 chips visible, 7 in the More menu, never all 9. Gap fix (third follow-up): the "More" pill moved INSIDE the `.saved-filters-bar__chips` container (as its last flex item) so it flows directly after the last chip with the same inter-chip gap instead of leaving a dead gap. Root cause of the gap: the pill was a sibling of the chips container, so the container's `clientWidth` (the fit-check's `available`) already excluded the pill's width, yet the check `used + moreWidth > available` subtracted the pill width again — double-reserving it, collapsing one extra chip and leaving ≥ pill-width of dead space. With the pill inside the container, `available` spans the pill's space and the check reserves it exactly once. A first attempt at this (content-sizing the container to `flex: 0 0 auto` + measuring from the bar) was reverted: a content-sized container makes `chipsEl.clientWidth` the content width, so `fullWidth <= available` is always true, overflow is never detected, and every chip renders inline at full page length (confirmed with the repro page: content mode → `chipsClientWidth` 765 > `barClientWidth` 676). The container stays `flex: 1`; only the pill's DOM position changed. Two more follow-ups: the More dropdown's menu chips no longer stretch full-width (`.saved-filters-bar__more-menu` gained `align-items: flex-start` — column flex defaults to `stretch` on the cross axis). Chip order reversed from alphabetical to oldest-first (`SavedFiltersBar` now sorts by `createdAt` ascending, so the earliest-saved preset sits leftmost; newest presets are the ones that collapse into the More menu when the row overflows) — the order test in `tests/savedFilters.test.tsx` pins this with distinct `createdAt` values.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes from the workspace root. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
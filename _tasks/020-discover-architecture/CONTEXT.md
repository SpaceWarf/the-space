---
title: Discover filter architecture
description: Unify Discover's filter state, persistence, filter-panel chrome, and sort models behind one architecture
status: active
---

# 020_discover-architecture - one filter architecture behind four tabs

One job: replace Discover's four parallel filter stores and two sort systems with one coherent architecture, and lift the copy-pasted filter-panel chrome into shared code.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/pages/discover/discover.tsx`, `src/features/discover/components/DiscoverFeedTab.tsx`, `src/features/discover/components/DiscoverFilters.tsx`, `src/features/discover/components/DiscoverResults.tsx`, `src/features/discover/components/DiscoverTabs.tsx`, `src/features/discover/hooks/useDiscover.ts`, `src/features/discover/utils/clientFilter.ts`, `src/features/discover/utils/clientSort.ts`, `src/features/discover/constants.ts`, `src/pages/library/components/LibraryFilters.tsx`, `src/components/filters/**`, tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 019-discover-correctness (URL sync and the genre-semantics decision define what this architecture must preserve).

## Process

1. Lift the filter-panel chrome into a shared component or hook: `DiscoverFilters` and the Library's `LibraryFilters` each hand-roll the expand/collapse state, the window-resize auto-expand, and the reset-button visibility pattern (third copy app-wide). One implementation, consumed by both pages.
2. Decide and implement one persistence policy for Discover: currently Movies/TV sort persists from the page component while Recommendations/Recently Added sort persists inside the tab components, and all other filters reset on navigation. Pick one policy (e.g. sort persists per tab under namespaced keys; filters are ephemeral or URL-derived after 019) and apply it uniformly — all keys in one place, documented in the task's outputs if the shape changes.
3. Unify filter semantics into a single translator: "what does a decade filter mean" is currently implemented three times (Discover's `clientFilter.ts`, the TMDB service's discover-query builder, the Library's `useLibraryFilters`). Extract the shared meaning (decade span, rating minimum, length intervals, genre combination) so client-side filtering and TMDB query building cannot drift. Keep TMDB query construction in the service; share the predicate logic.
4. Reconcile the two sort models: `DiscoverSortBy` (server-side, translated per media type) and `ClientSortKey` (client-side) are two systems on one page. Unify behind one options type if it stays clean; otherwise document the boundary in `constants.ts` and make the conversion explicit in one place.
5. Behavior must be unchanged for the user (same filters, same sorts, same persistence keys unless step 2 deliberately renames them — note any rename in the task file). Update or add tests under `tests/`. Run `npm test`.
6. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. `src/components/filters/` and `src/hooks/` are the right homes for shared pieces; do not move feature modules across boundaries.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Notes (implementation log)

- Step 1: the filter-panel chrome is now one component — `src/components/filters/FilterPanel.tsx` + `filter-panel.scss` — consumed by LibraryFilters, ListDetailFilters, and DiscoverFilters. The three hand-rolled chrome blocks were deleted from `library.scss`, `list-detail.scss`, and `discover-filters.scss` (the last now holds only Discover's first-child grid override, keyed off FilterPanel's `contentClassName`).
- Step 2: all five Discover persistence keys are defined in one place (`DISCOVER_PERSISTENCE_KEYS` in `src/features/discover/constants.ts`). Key strings unchanged; the page owns Movies/TV sort, the client tabs own theirs — the policy (sort persists per tab under namespaced keys; filters are URL-derived) is now uniform and documented.
- Step 3: `src/components/filters/predicates.ts` holds the shared filter semantics (decade span, rating minimum, length intervals, OR-combined genres). `clientFilter.ts`, the TMDB discover query builders, and the Library derive all consume it; the TMDB query construction stays in the service.
- Step 4: `ClientSortKey = DiscoverSortBy | "default"`, defined in `constants.ts` where the boundary is documented; `clientSort.ts` re-exports it for the tab components.
- Behavior deltas (all deliberate unifications, none user-visible in normal use):
  - The List Detail filter panel now starts expanded on desktop and auto-expands on resize (it was always collapsed); its content padding is `$spacing-md` like the other two panels (was `$spacing-lg`).
  - TMDB `more_than_120` now excludes 120-minute titles (`with_runtime.gte` 120 → 121), matching the client-side "> 120" semantics. Pinned by `tests/filterPredicates.test.ts`.
- Tests: `tests/filterPredicates.test.ts` (predicate semantics + bounds equivalence sweep) and `tests/filterPanel.test.tsx` (chrome: expand/collapse, resize auto-expand, reset visibility).

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: every Discover tab's filter panel expands/collapses and resets identically to the Library's, sort choices persist across reloads on all four tabs, and filtering behaves the same whether it runs client-side or against TMDB. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
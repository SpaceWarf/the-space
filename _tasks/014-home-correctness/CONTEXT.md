---
title: Homepage correctness pass
description: Fix four correctness bugs on the Home page: skeleton-on-empty, season miscounting, stat click-throughs, stale scroll arrows
status: backlog
---

# 014_home-correctness - four home bugs, one pass

One job: make the Home page's empty state, collection completion math, stat click-throughs, and scroll arrows correct without changing the page's design.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (only if the task touches Firestore shapes)
- Working (this task): `src/pages/home/home.tsx`, `src/features/home/components/HomeStats.tsx`, `src/features/home/components/HomeSection.tsx`, `src/features/home/components/AlmostCompletedCollections.tsx`, `src/features/lists/components/ListCard.tsx`, `src/state/list.ts` (read; use its helpers), tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 011-library-filters-correctness (its URL-sync fixes are what make the stat click-throughs reliable).

## Process

1. Fix: empty library shows a skeleton forever. `home.tsx` renders `home__skeleton-rows` whenever `items.length === 0`, which is also true for a genuinely empty library — those users never see an empty state or CTA. Distinguish loading from empty: show the skeleton only while data is actually loading, and give empty-library users a proper empty state (reuse the `EmptyState` component and the Discover/Add CTAs the Library page uses).
2. Fix: TV-season miscounting in collection stats — two places share the bug. (a) `AlmostCompletedCollections.tsx` matches collection items to library items by `tmdbId` only, so a collection containing season 1 of a show pulls in every season of that show from the library, inflating watched counts and completion percentage. (b) `ListCard.tsx`'s `listItems` memo has the same tmdbId-only match, inflating the watched/watching stats on collection cards. Match on tmdbId + seasonNumber using the existing `listItemMatchesItem` helper from `src/state/list.ts` in both, and fix the `notInLibrary = collection.items.length - collectionItems.length` subtraction so it stays correct when one collection entry matches multiple library items (multiple seasons of the same show).
3. Fix: verify the Home stat click-throughs work end to end. `HomeStats.tsx` navigates to `/library?status=...` and `?mediaType=...`; with 011's URL-sync fixes these should now drive the Library filters reliably. Add a test covering the round trip (Home stat click → Library filters reflect the param), and fix here anything still broken on the Home side.
4. Fix: scroll arrows go stale on resize. `HomeSection.tsx` computes scroll metrics on attach and on scroll but has no resize/orientation listener, so arrow enabled-state is wrong after the window resizes. Add a resize listener (the pattern used in `src/pages/library/components/LibraryFilters.tsx`) or move to a `ResizeObserver` if it falls out naturally — full scroll-machinery cleanup belongs to 015, keep this minimal.
5. Add or update tests under `tests/` for the completion math (step 2) and the stat round trip (step 3). Run `npm test`.
6. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. No redesign; correctness only.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: an empty-library account sees an empty state (not skeletons), a collection with one TV season shows correct completion, and each Home stat card lands on the Library filtered accordingly. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
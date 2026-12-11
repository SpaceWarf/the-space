---
title: Homepage, collections, and rankings dedup
description: Extract the duplicated item-membership, CRUD, and share logic across Home, List Detail, Ranking Detail, Lists, Rankings, and Library pages into shared hooks
status: backlog
---

# 015_home-dedup - one implementation behind every entity handler

One job: remove the duplication between `home.tsx`, `list-detail.tsx`, `ranking-detail.tsx`, `lists.tsx`, `rankings.tsx`, and the Library page by extracting shared hooks, without changing user-visible behavior.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (only if the task touches Firestore shapes)
- Working (this task): `src/pages/home/home.tsx`, `src/pages/list-detail/list-detail.tsx`, `src/pages/ranking-detail/ranking-detail.tsx`, `src/pages/ranking-detail/hooks/useRankingDragDrop.ts`, `src/pages/library/library.tsx`, `src/pages/lists/lists.tsx`, `src/pages/rankings/rankings.tsx`, `src/features/lists/components/ListCard.tsx`, `src/features/rankings/components/RankingCard.tsx`, `src/hooks/` (new hooks), `src/features/home/components/HomeSection.tsx`, `src/features/home/components/HomeStats.tsx`, tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 014-home-correctness (its completion-math fix defines the correct identity matching the shared hooks must use).

## Process

1. Extract item-membership handlers into a shared hook (e.g. `useItemMembership` in `src/hooks/`): `handleStatusChange`, add-to-list / remove-from-list, add-to-ranking / remove-from-ranking, and add-to-library-from-metadata (`handleAddToLibrary`, currently duplicated between `list-detail.tsx` and `ranking-detail.tsx`, each with an odd mid-function dynamic `import()` of TmdbService — use a top-level import in the hook). `home.tsx`, `library.tsx`, `list-detail.tsx`, and `ranking-detail.tsx` currently carry near-verbatim copies, including five inline copies of the tmdbId+seasonNumber identity check (`ranking-detail.tsx` alone has two, and `useRankingDragDrop.ts` re-implements the same match inline in four handlers: `handleRankedSectionDrop`, `handleDrop`, `handleUnrankedDrop`, `handleUnrankedItemClick`) — route all of them through `listItemMatchesItem` from `src/state/list.ts` inside the hook.
2. Extract the ranking synthetic-ID scheme (`ranking-item-${tmdbId}-s${seasonNumber}`, currently defined in three places: the `rankingItems` memo, the `unrankedItems` memo, and consumed by the drag-drop hook) into one exported helper next to `listItemMatchesItem`, so the key format cannot drift.
3. Extract collection/ranking CRUD+share handlers into shared hooks (e.g. `useCollectionCrud`, `useRankingCrud`): edit name, delete, toggle pin, share, remove-shared. `home.tsx`, `lists.tsx`, `rankings.tsx`, and `ranking-detail.tsx` mirror each other; make them consume the same hook so the behavior exists once. While there, fix the hubs' inconsistent error handling: `lists.tsx` and `rankings.tsx` use bare `console.error` for pin/delete/remove-shared (pin toggle gives the user no feedback at all on failure) and have no catch on create — standardize on `ErrorHandler.handle` + toast inside the shared hook.
4. Make ownership and share-info single-source: the hubs recompute `isOwned` in their `renderCard` even though the cards compute it internally; and share-info derivation is duplicated (the hubs use `useSharedEntities` while `home.tsx`, `list-detail.tsx`, and `ranking-detail.tsx` hand-roll the accepted/pending request filtering). Fold the hand-rolled pages onto `useSharedEntities` and derive ownership once. Also remove the `as User` cast with the fabricated "Unknown User" fallback in `ranking-detail.tsx`'s recipient-listings effect — derive the user or render the fallback without the cast.
5. Simplify `HomeSection.tsx`'s scroll machinery as part of the extraction: replace the `forceUpdate` counter (currently re-renders the section on every scroll event) with proper state, drop the eslint-disabled callback-ref closure in favor of a clean ref/effect, and stop hardcoding `scrollStep = 708` (derive from the actual card width or measure the row). Keep the existing arrows/wrap/collapse behavior identical for the user.
6. Reduce `HomeStats.tsx`'s six copy-pasted button blocks to a config array mapped to cards — same markup output, same aria-labels, same click-throughs.
7. Behavior must be unchanged: same Firestore writes, same toasts, same error handling, same localStorage keys. Update or add tests under `tests/` for the new shared hooks. Run `npm test`.
8. Hard limits: no `any`, no non-null assertions, no type assertions to paper over missing data, feature isolation — see architecture.md. `src/hooks/` is the right home for cross-page hooks; do not move feature modules across boundaries in this task.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and no page file contains an inline copy of the tmdbId+seasonNumber identity check (grep `src/pages/` for the pattern; all copies live in the shared hook). A person clicks through in `npm run dev`: home, library, list detail, and ranking detail offer identical poster actions (status, add-to-list, add-to-ranking, delete, add-to-library), and the collection/ranking hub cards behave identically to their detail pages. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
---
title: Homepage, collections, and rankings dedup
description: Extract the duplicated item-membership, CRUD, and share logic across Home, List Detail, Ranking Detail, Lists, Rankings, and Library pages into shared hooks
status: active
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

## Notes (implementation log)

- Shared hooks (both in `src/hooks/`, exported from the barrel): `useItemMembership.ts` (handleStatusChange, add/remove list + ranking — library-id and identity variants — addIdentityToLibrary with a top-level `TmdbService` import) and `useEntityCrud.ts` (generic `kind: "list" | "ranking"`: create/rename/remove rethrow after ErrorHandler+toast so NameFormModal/ConfirmModal stay open; togglePin/removeShared catch+toast; `removeShared` resolves `Promise<boolean>` so detail pages navigate only on success; `getSharedWith` replaces the hand-rolled share-request→recipient resolution).
- Identity helpers in `src/state/list.ts`: `ItemIdentity`, `findListItemMetadata`, `filterOutListItemMetadata`, `itemIdentityKey` (composite map key), `rankingItemId` (synthetic ranking key). `listItemMatchesItem` now takes an `ItemIdentity`. Grep of `src/pages/` confirms no inline tmdbId+seasonNumber identity checks, composite keys, or `ranking-item-` literals remain — the drag-drop hook's four inline checks, both ranking-detail filters, the ReadOnly/Ranked/Unranked section lookups, and all six page memos route through the shared helpers.
- Message preservation: per-page `messages` config keeps user-visible strings exact — list-detail overrides `listNotFound: "Collection not found"` + `itemNotFound: "Item not found in collection"`; ranking-detail overrides `itemNotFound: "Item not found in ranking"`; the page-level wrappers keep the "Item metadata not found in collection" / "User not authenticated" guards. Home/library keep the default wording.
- Share derivation: `home.tsx`, `list-detail.tsx`, and `ranking-detail.tsx` now use `useSharedEntities` (accepted incoming → `sharedMap`, outgoing counts → `shareCountMap`) instead of hand-rolled filtering; list-detail's `shareCount` keeps its `isShared → 0` guard, ranking-detail's does not (matching each page's original behavior). Hubs' redundant `isOwned` recompute in `renderCard` removed (cards compute ownership internally).
- `as User` cast removed: `RecipientRankingsTabs` prop is now `user: User | null`; the fabricated "Unknown User" fallback User is gone — the tab renders `user?.name || "Unknown User"` and `getUserInitials` accepts null.
- Hubs' error handling standardized: bare `console.error` (pin/delete/remove-shared) and missing create catches replaced by ErrorHandler.handle + toast inside `useEntityCrud` (the task-approved behavior change).
- HomeSection scroll machinery: `forceUpdate` counter replaced with `rowMetrics` state; the eslint-disabled callback ref replaced with a plain `containerRef` + effect keyed on `[isExpanded, isWrap]`; `scrollStep` is measured from the real first-card width + gap (×3 cards) instead of the hardcoded 708. Arrows/wrap/collapse behavior identical.
- HomeStats: six copy-pasted button blocks → one config array mapped to cards; same markup, aria-labels, click-throughs.
- Tests: `tests/sharedHooks.test.tsx` (15 tests) covers the identity helpers, membership auth guards + duplicate guard + message overrides + TMDB enrichment path, CRUD rethrow/catch semantics, removeShared success boolean, getSharedWith fallback, and useSharedEntities derivation. Full suite: 26 files / 150 tests passing; lint clean (only the pre-existing SignupForm warning).
- Behavior changes (task-approved): hubs' pin/delete/remove-shared failures now toast instead of console.error-ing silently. Everything else behavior-preserving (same Firestore writes, toasts, localStorage keys).
- Pending: manual click-through (home, library, list detail, ranking detail poster actions; hub cards vs detail pages) before check.md is written.

## Check

`npm run lint && npm test` passes, and no page file contains an inline copy of the tmdbId+seasonNumber identity check (grep `src/pages/` for the pattern; all copies live in the shared hook). A person clicks through in `npm run dev`: home, library, list detail, and ranking detail offer identical poster actions (status, add-to-list, add-to-ranking, delete, add-to-library), and the collection/ranking hub cards behave identically to their detail pages. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
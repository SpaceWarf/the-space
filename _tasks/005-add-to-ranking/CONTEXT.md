---
title: Add to Ranking from posters
description: Mirror the multi-select Add to List flow for rankings — a poster overlay action opens a ranking picker that adds or removes the item from the user's rankings.
status: active
---

# 005_add-to-ranking - rankings get the list flow

One job: everywhere a poster offers "Add to list", it also offers "Add to ranking", opening a multi-select picker (same pattern as `AddToListModal`) that adds the item to the checked rankings' `unrankedItems` and removes it from the unchecked ones.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (rankings collection shape, `src/state/ranking.ts`)
- Reference (pattern to mirror): `src/components/add-to-list-modal/AddToListModal.tsx` — multi-select checkboxes, search filter, already-in indicator, diff-based save
- Working (this task):
  - New: `src/components/add-to-ranking-modal/` (`AddToRankingModal.tsx` + `add-to-ranking-modal.scss` + `index.ts`)
  - `src/components/poster/Poster.tsx` (+ `poster.scss` if needed) — new overlay menu item and props
  - `src/features/library/components/LibrarySections.tsx`, `src/features/home/components/HomeSections.tsx` — prop pass-through
  - `src/pages/library/library.tsx`, `src/pages/home/home.tsx`, `src/pages/list-detail/list-detail.tsx` — fetch rankings, add/remove handlers
  - `src/services/rankingService.ts` — append/remove item helpers (mirroring the `unrankedItems` convention in `AddItemToRankingModal`)
  - `tests/addToRanking.test.tsx` — new Vitest test for the modal's diff behavior

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Build `AddToRankingModal` in `src/components/` mirroring `AddToListModal`: props `isOpen`, `onClose`, `item`, `rankings: Ranking[]`, `loading`, `onAddToRanking(rankingId)`, `onRemoveFromRanking(rankingId)`. Membership = the item's `tmdbId` appears in a ranking's `items` or `unrankedItems` (same check `AddItemToRankingModal` uses). Search filter, per-ranking item count, "already in" badge, diff-based save (adds checked-not-in, removes unchecked-in) — same UX as the list modal.
2. Add service helpers in `RankingService`: append an item to a ranking's `unrankedItems` and remove it from `items` + `unrankedItems`, both idempotent by `tmdbId`. Expose via `FirestoreService` like the other ranking methods.
3. Wire `Poster`: new optional props `rankings` + `onAddToRanking` + `onRemoveFromRanking`; overlay menu item "Add to ranking" (icon `fas fa-ranking-star`) shown when rankings are provided; renders `AddToRankingModal` beside `AddToListModal`.
4. Pass the props through `LibrarySections` and `HomeSections`; in the library, home, and list-detail pages, load rankings with the existing `useRankings` hook from `src/features/rankings` and pass handlers down. Pages may import from any feature; features must not import other features.
5. Add `tests/addToRanking.test.tsx` covering: already-in detection across `items`/`unrankedItems`, add-on-save for newly checked, remove-on-save for de-checked.
6. Hard limits: no `any`, no non-null assertions, strict TypeScript, v2 SDK — see architecture.md. No new Firestore collection: this writes the existing `rankings` documents only.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks a poster's "Add to ranking" in `npm run dev`, confirms the picker lists their rankings with correct membership, saves, and sees the item appear (unranked) on the ranking detail page. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.

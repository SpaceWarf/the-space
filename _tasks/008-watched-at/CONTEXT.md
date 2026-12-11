---
title: Watched-at timestamp + backfill migration
description: Items record when they were watched — watchedAt is stamped on transition to watched, and a one-time idempotent migration backfills it from updatedAt for already-watched items.
status: done
---

# 008_watched-at - record when items were watched

One job: add a `watchedAt` attribute to library items, stamped whenever an item transitions into the watched state, with an idempotent migration that backfills existing watched items from their last-updated date so historical watch data is preserved.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (task touches Firestore shapes)
- Working (this task): `src/state/item.ts`, `src/services/itemService.ts`, `src/services/firestore.ts`, `src/contexts/DataProvider.tsx`, `tests/watchedAt.test.ts` (new)

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Data shape first (data-model rule): add `watchedAt?: Date` to `Item` in `src/state/item.ts` — optional because only watched items carry it (to_watch items never have one).
2. Stamp on transition (`src/services/itemService.ts`): `ItemService.updateItem` sets `watchedAt` when status transitions into watched (re-marking an already-watched item keeps the original timestamp); `ItemService.createItem` stamps when an item is created directly as watched. Every read path converts the stored Timestamp back to a Date alongside `createdAt`/`updatedAt`.
3. Migration (`src/services/itemService.ts`): `ItemService.backfillWatchedAt()` queries items where status is watched and writes `watchedAt = updatedAt` on documents missing it — chunked at Firestore's 500-op batch cap, idempotent (repeat runs are no-ops, self-healing across sessions). Exposed via the `FirestoreService` facade (`src/services/firestore.ts`) and triggered fire-and-forget once per session from `DataProvider`'s initial load (`src/contexts/DataProvider.tsx`) so it never blocks app load. Single-field query only — no new composite index in `firestore.indexes.json`.
4. Stats consumers (`src/features/profile/hooks/useLibraryStats.ts`, `src/features/profile/components/RecentlyWatchedSection.tsx`, `src/pages/library/library.tsx`): update all stats selectors to prefer `watchedAt` over `updatedAt` when computing time-based statistics (streaks, year-over-year, day-of-week, daily/monthly series, heatmap, TV dedup, recently-watched sort, library watched-date filter). Each selector falls back to `updatedAt` when `watchedAt` is undefined, preserving backward compatibility during the migration window. This supersedes task 007's explicit deferral of the `watchedAt` timestamp.
5. Tests: `tests/watchedAt.test.ts` (new) — transition stamping, no re-stamp when already watched, create-time stamping, migration backfill + idempotency. `tests/libraryStats.test.ts` — update all stats tests to use `watchedAt` instead of `updatedAt`, add fallback coverage. Run `npm run lint` and `npm test` from the workspace root.
6. Hard limits: no `any`, no non-null assertions; functions untouched (no Cloud Functions changes); feature isolation untouched (no feature imports added).

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes from the workspace root. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
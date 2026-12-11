---
title: Collections and rankings hub UX
description: URL-synced search, sorting, progress, and dead-end fixes for the collections and rankings hubs and detail pages
status: backlog
---

# 017_lists-hub-ux - make the hubs browsable, not just listable

One job: bring the collections and rankings hubs (and their detail pages) up to the Library page's browsing standard — searchable via URL, sortable, and showing progress.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/pages/lists/lists.tsx`, `src/pages/rankings/rankings.tsx`, `src/pages/list-detail/list-detail.tsx`, `src/pages/ranking-detail/ranking-detail.tsx`, `src/pages/list-detail/components/ListDetailHeader.tsx`, `src/pages/list-detail/components/ListDetailFilters.tsx`, `src/pages/ranking-detail/components/RankingDetailHeader.tsx`, `src/features/lists/components/ListCard.tsx`, `src/features/rankings/components/RankingCard.tsx`, `src/components/entity-index/**` (read), tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 012-library-filter-model (the filter model gives the detail pages URL sync for free; build on it, don't duplicate it), 015-home-dedup (shared handlers mean this task changes hub behavior in one place).

## Process

1. URL-sync both hubs' searches: move `searchQuery` in `lists.tsx` and `rankings.tsx` from `useState` to the URL (`?search=`), matching the pattern the Library page uses after 011/012 — Back/Forward and shared links work. Extend collections search to item titles inside collections (an item-title hit should surface its collection, ideally with a hint of which title matched).
2. Add sorting to both hubs: currently fixed (pinned first, then alphabetical). Offer at least "Recently updated" (`updatedAt` exists on both entities) alongside the current default; persist the choice like the Library persists sort.
3. Remove the delete latency gap: both hubs' delete handlers await a Firestore fetch of share requests before the modal appears, so the click looks dead. Open the modal immediately with a loading state for the shared-with list inside.
4. Give both detail pages' "not found" states an escape: add a button linking back to the relevant hub (`/collections`, `/rankings`).
5. Show collection progress on the list-detail header: watched/total (and watching) as a progress indicator, so the page people use to track progress actually shows it. Reuse the stats already computed for `ListCard`/`AlmostCompletedCollections` — after 014's fix those counts are season-correct.
6. Add or update tests under `tests/` for the URL-synced searches and the new sorts. Run `npm test`.
7. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. No new data fields; this task is UI/state only.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: both hubs' searches survive reload and Back/Forward (collections search also finds by item title), hub sorting switches to recently-updated and persists, the delete modals open instantly, the list-detail header shows progress, and both not-found states offer a way home. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
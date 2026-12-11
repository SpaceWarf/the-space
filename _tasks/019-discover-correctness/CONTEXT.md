---
title: Discover correctness pass
description: Fix seven correctness bugs on the Discover page: URL sync, genre semantics, dead infinite scroll, misleading empty states, and more
status: backlog
---

# 019_discover-correctness - seven discover bugs, one pass

One job: make the Discover page's filters, pagination, and empty states correct and consistent with the rest of the app, without redesigning it.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/pages/discover/discover.tsx`, `src/features/discover/components/DiscoverFeedTab.tsx`, `src/features/discover/components/DiscoverFilters.tsx`, `src/features/discover/components/TagSearchFilter.tsx`, `src/features/discover/hooks/useDiscover.ts`, `src/features/discover/hooks/useLibraryTmdbIds.ts`, `src/features/discover/utils/clientFilter.ts`, `src/state/discover.ts`, tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Cross-reference: 011-library-filters-correctness (fixes the same `hasActiveFilters`-omits-`year` bug in the Library and List Detail pages; coordinate so the shared helper from this task's step 4 is the one 011 also uses, or land whichever comes first and align the other).

## Process

1. URL-sync the Discover filters: currently only the tab param is synced. Serialize the active tab's filters (genreIds, decade, year, rating, length, language, cast) into the URL like the Library page does after 011, so reload, Back/Forward, and shared links preserve them. Keep the existing tab-param behavior and the "recommendations requires a username" fallback.
2. Resolve the genre-semantics split: the shared `GenreFilter` component is OR-combined in the Library (`useLibraryFilters`) but AND-combined in Discover's `clientFilter.ts`. Pick one semantic (decide: match the Library's OR unless there's a reason TMDB's AND behavior must be preserved for client-filtered tabs) and make both pages behave the same; if the difference is intentional, surface it in the UI (filter label/hint) instead of leaving it silent.
3. Fix the dead infinite scroll: `DiscoverFeedTab` renders the sentinel only when the library-filtered `results.length > 0`, so a page whose every title is already in the library unmounts the sentinel and the feed can never load more. Drive the sentinel off the unfiltered feed state (`hasMore` from `useDiscover`), not the post-filter view.
4. Fix the misleading empty state: when discover results exist but were all removed because they're in the user's library, say so ("You already own everything matching these filters") instead of "Try adjusting your filters". `RecentlyAddedTab` already distinguishes its empty cases; give `DiscoverFeedTab` the same treatment.
5. Fix `hasActiveFilters` in `DiscoverFilters.tsx` omitting `year` — and extract the whole "are any filters active" computation into one shared helper used by Discover, the Library (011), and the List Detail page, so the pattern stops being hand-rolled per page.
6. Fix `TagSearchFilter`'s debounce being reset on every render: the inline `search` prop changes identity each render, re-running the effect. Stabilize the reference (callers pass a `useCallback`'d search, or the component accepts a stable service function).
7. Clamp pagination to TMDB's 500-page / 10,000-result cap in `useDiscover` so `hasMore` never drives a request TMDB will reject.
8. Add or update tests under `tests/` for the URL sync (step 1), the genre semantics decision (step 2), and the sentinel/empty-state fixes (steps 3-4). Run `npm test`.
9. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. No new filters and no visual redesign.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: filters survive reload and Back/Forward on every tab, a shared filtered link reproduces the view, the genre filter means the same thing in Discover and the Library, and scrolling never dead-ends when library titles fill a page. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
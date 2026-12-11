---
title: Stats tab uplift
description: Profile Stats tab — new stat dimensions (movie/TV split, ratings, runtime, current streak, day-of-week, year-over-year), chart upgrades (range filter, count↔hours, click-to-filter, TV dedup, heatmap), unified Most-Watched cards with polish, and a perf pass (pure stats selectors, chart memoization).
status: active
---

# 007_stats-tab-uplift - the stats tab earns its keep

One job: make the profile Stats tab (`src/features/profile/components/LibraryStatsSection.tsx`) a richer, faster, more scannable surface — new dimensions, interactive charts, one unified list-card component — without changing what is stored in Firestore or where.

## Scope decisions (2026-12-10)

- **Top actors/cast is out.** `Item` (`src/state/item.ts` → `TmdbEnrichedItem` in `src/state/tmdb.ts`) stores no cast; ranking actors would need a Firestore shape change (data-model.md territory) or unbounded per-title TMDB credits fetches. Revisit only if the data model grows a cast field.
- **No `watchedAt` timestamp.** All time-based stats keep using `updatedAt` as the watch-date proxy; editing an item still shifts charts/streaks. Accepted trade-off — a data-model change was explicitly deferred.
- **No friend comparison, badges, year-in-review, or export.** Social and gamification ideas are deferred to future tasks.
- **No skeleton loaders.** `DataProvider` gates the whole app on every listener's first snapshot (`src/contexts/DataProvider.tsx`), so the Stats tab never renders in a loading state; skeletons would be dead code.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task):
  - `src/features/profile/components/LibraryStatsSection.tsx` — decompose to layout-only; consume the new hook
  - `src/features/profile/hooks/useLibraryStats.ts` — **new**: pure stats computation extracted from the component above
  - `src/features/profile/components/DailyLineChart.tsx`, `MonthlyBarChart.tsx` — memoization, click-to-filter, stable data
  - `src/features/profile/components/HeatmapCalendar.tsx` + `src/features/profile/styles/heatmap-calendar.scss` — **new**: GitHub-style year activity view (plain CSS grid, no new d3 surface)
  - `src/features/profile/components/MostWatchedListCard.tsx` — **new**: one generic ranked-list card replacing the five duplicated blocks
  - `src/features/profile/styles/library-stats-section.scss` — layout for new tiles/cards/heatmap
  - `src/pages/library/hooks/useLibraryFilterState.ts`, `src/pages/library/library.tsx`, `src/pages/library/components/LibraryFilters.tsx` — accept a new `watched` URL param (click-to-filter target)
  - `tests/libraryStats.test.tsx` — **new** Vitest test for the extracted pure functions (pattern: existing `tests/*.test.tsx`)

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder. Do NOT touch `src/features/lists/`, `src/features/rankings/`, or `src/contexts/DataProvider.tsx` — the data layer is out of scope.

## Process

1. **Extract pure stats computation** into `src/features/profile/hooks/useLibraryStats.ts`: move every derivation out of `LibraryStatsSection` (overview stats, longest/current streak, most-watched lists, daily/monthly series, TV dedup by `tmdbId`) into pure functions taking `items` and returning memoized results. Cover the pure functions with `tests/libraryStats.test.tsx` (streaks incl. current streak, TV dedup, decade bucketing, year-over-year deltas). `LibraryStatsSection` becomes layout only.
2. **New dimensions**: Movies-vs-TV split (counts + hours tiles); average rating of watched items + a top-rated list; runtime card (average movie runtime, average episode runtime, longest watched); **current** streak tile beside longest; a day-of-week activity row (Mon–Sun counts from `updatedAt`, display-only); year-over-year delta badges (▲/▼) on the Watched and Hours-Watched tiles.
3. **Chart upgrades**: time-range filter on the daily chart (30d / 90d / 1y / all — replaces the hardcoded 90 days); count↔hours toggle for both charts; TV shows deduped by `tmdbId` in the time series too (attribute a show to its earliest `updatedAt` among seasons, so charts agree with the Most-Watched lists); clicking a daily point or monthly bar navigates to the Library with a `watched` param (step 4); `HeatmapCalendar` renders the last 365 days as a CSS-grid heatmap with per-day tooltips and aria-labels.
4. **Library click-to-filter**: `useLibraryFilterState.ts` parses a `watched` URL param accepting `YYYY-MM-DD` (single day) or `YYYY-MM` (whole month) and filters items whose `updatedAt` falls in that range; surface it as a clearable active filter consistent with the existing `director`/`decade`/`year` params (same parse-and-seed-from-URL pattern). This is the only cross-feature surface in the task: a URL contract between the profile tab and the library route — no feature imports another feature.
5. **Layout & polish**: replace the five copy-pasted "Most Watched X" blocks with one `MostWatchedListCard` component (rank, name, count, proportional share bar behind each row), arranged in a two-column grid; humanize hours ("142 hours" → "5d 22h"); give empty dimensions an empty state with a CTA (link to Discover or Library) instead of hiding the card; put chart type and range in the URL (`?tab=stats&chart=daily&range=90`) using the same search-params pattern as `ProfileTabs`.
6. **Perf pass**: `React.memo` both chart components and pass stable series references from `useLibraryStats`; attempt selective d3 submodule imports (`d3-scale`, `d3-shape`, `d3-selection`, …) in place of `import * as d3` — keep the namespace import if the profile chunk does not measurably shrink.
7. Hard limits: no `any`, no non-null assertions, strict TypeScript, feature isolation — profile changes stay in `src/features/profile/` plus the library URL-param contract; no Firestore shape changes; SASS follows the existing BEM-ish `block__element--modifier` naming in `src/features/profile/styles/`.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person opens the Stats tab in `npm run dev` and confirms: new tiles and cards render with real data; the daily chart range filter and count↔hours toggle work; clicking a chart point/bar lands on the Library filtered to that date and the filter is clearable; a multi-season TV show is counted once in the charts; the five Most-Watched lists render from one component with share bars and empty states; chart type/range survive a reload via the URL; the heatmap matches the daily chart. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.

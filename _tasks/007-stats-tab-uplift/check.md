pending: automated checks pass; human browser verification required before this line becomes `pass`

## Automated checks (2026-12-10)

- `npm run lint` — 0 errors (1 pre-existing warning in `src/features/signup/components/SignupForm.tsx`, untouched)
- `npm test` — 76 tests passed (17 files), including the new `tests/libraryStats.test.ts`
- `npm run build` — clean (`tsc -b && vite build`); profile chunk 144 kB raw, d3 tree-shaken into it

## Implementation summary

### New stats engine (perf refactor)
- `src/features/profile/hooks/useLibraryStats.ts` — all stats computation extracted from the 826-line `LibraryStatsSection` monolith into pure, unit-tested functions + one memoized hook. The component is now layout-only.
- TV dedup by `tmdbId` (attribute each show to its earliest-updated season) now applied consistently to charts AND ranked lists (previously lists deduped, charts didn't).
- Both D3 charts wrapped in `React.memo`; series references are stable via `useMemo`.

### New dimensions
- Overview tiles: Movies Watched, TV Shows Watched, Avg Rating, Current Streak (counts only if last watched day is today/yesterday), YoY delta badges (▲/▼/±0%/new) on Watched and Hours-Watched tiles.
- Day-of-week activity bars (Mon–Sun, from `updatedAt`).
- Runtime profile card: avg movie runtime, avg episode runtime, longest movie watched.
- Humanized hours everywhere (`formatHours`: <24h → "18h", else "5d 22h"; `formatMinutes`: "1h 48m").

### Chart upgrades
- URL state: `?chart=daily|monthly&range=30|90|365|all&metric=count|hours` (derived from URL, `replace: true` — no state-sync loops; survives reload, deep-linkable).
- Count↔hours metric toggle on both charts; daily range filter 30d/90d/1y/All.
- Click-to-filter: daily point / monthly bar navigates to Library with a `watched` URL param (`YYYY-MM-DD` or `YYYY-MM`).
- `HeatmapCalendar` — GitHub-style 365-day activity grid (Monday-first, CSS grid, no new d3 surface), per-cell title/aria tooltips, today outlined.

### Layout & polish
- `MostWatchedListCard` — one generic ranked-list component (rank badge, name, count, proportional share bar, empty state with Discover CTA) replacing the five copy-pasted blocks: Directors & Creators, Genres, Production Companies, Decades, Countries — plus a new Top Rated Watched list.
- Every ranked list row is click-through to the Library with the matching filter param (genres resolve name→id from the user's own items).
- Empty states with CTA instead of hidden cards.

### Library click-to-filter (the one cross-feature surface — a URL contract, no feature imports another feature)
- `parseWatchedParam`/`formatWatchedParam` + `WatchedDateFilter` in `src/components/filters/`.
- `useLibraryFilterState` seeds `watchedFilter` from the URL, includes it in `hasActiveFilters`, reset, and URL sync; `library.tsx` applies the range filter on `updatedAt` and renders a clearable banner ("Filtered to items watched in June 2026" + Clear).

### Scope decisions honored
- Top actors/cast excluded (no cast field on `Item` — would need a data-model change).
- No `watchedAt` field; `updatedAt` remains the watch-date proxy.
- No skeleton loaders (`DataProvider` gates the whole app on first snapshots).
- Social/gamification features deferred.
- d3 kept as `import * as d3` namespace import: selective submodule imports would need 4 new @types packages; Vite tree-shakes the ESM namespace import (profile chunk measures 144 kB raw with d3 included).

## Human check remaining (from CONTEXT.md Check section)

Open the Stats tab in `npm run dev` and confirm:
1. New tiles and cards render with real data
2. Daily chart range filter and count↔hours toggle work
3. Clicking a chart point/bar lands on the Library filtered to that date, and the filter is clearable
4. A multi-season TV show is counted once in the charts
5. The Most-Watched lists render from one component with share bars and empty states
6. Chart type/range survive a reload via the URL
7. The heatmap matches the daily chart

When verified, change the first line of this file to `pass` and set `status: done` in CONTEXT.md.

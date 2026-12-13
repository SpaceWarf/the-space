---
title: Discover browsing UX
description: Result counts, scroll reset, tabpanel semantics, and accessibility polish for the Discover page
status: active
---

# 021_discover-ux - make Discover pleasant to browse

One job: bring the Discover page's browsing experience up to the app's best standard — counts, scroll behavior, and correct tab semantics.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/features/discover/components/DiscoverFeedTab.tsx`, `src/features/discover/components/DiscoverTabs.tsx`, `src/features/discover/components/RecentlyAddedTab.tsx`, `src/features/discover/components/RecommendationsTab.tsx`, `src/features/discover/hooks/useDiscover.ts`, `src/features/discover/styles/**`, `src/pages/discover/discover.scss`, tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 020-discover-architecture (the unified filter architecture determines where counts and scroll resets live).

## Process

1. Show a result count: TMDB returns `total_results`; surface it ("1,234 titles") near the sort toolbar on the Movies/TV tabs so filter changes have a visible magnitude. Keep it a status region so screen readers announce updates. Client-filtered tabs (Recently Added, Recommendations) show their post-filter count against the loaded total.
2. Reset scroll on tab switch and on filter changes that reload the feed: a user deep in infinite scroll currently lands mid-page in new content. Scroll the results container (or window, per the app's scroll model) to top on those transitions — but not on `loadMore` appends.
3. Fix the tab semantics: `DiscoverTabs` has `role="tablist"`/`role="tab"` but no `role="tabpanel"`/`aria-controls` wiring. Connect tabs to their panels (or drop the tablist role and use a plain button group if the panels don't fit the ARIA pattern — decide deliberately and note it).
4. Add a visible, keyboard-accessible hint for the disabled Letterboxd tab: the current explanation lives only in a `title` attribute, invisible to keyboard and screen-reader users. Use `aria-description` or a visually-hidden instruction; keep the navigate-to-Profile behavior.
5. Copy decision for the Recently Added tab: state plainly whether TV series are absent by design or not yet supported ("Movies only for now" if that's the decision). One sentence, in the existing notice.
6. Add or update tests under `tests/` for the count rendering and any semantics changes. Run `npm test`.
7. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. No new data sources; presentation only.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: counts appear and update with filters, switching tabs or filters never leaves them mid-page, and a screen reader announces the tabs and the Letterboxd tab's disabled state. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.

## Notes (implementation record)

- Status: implemented; automated checks green (32 files / 191 tests, lint clean except the pre-existing SignupForm warning, tsc clean). Awaiting the person click-through in `npm run dev` before check.md is written.
- **Counts (step 1)**: `useDiscover` now exposes `total` (TMDB `total_results`; reset to 0 on error). The Movies/TV tabs render it as `"1,234 titles"` (`toLocaleString`) in a `role="status"` span that is the first toolbar child, pushed to the leading edge by `margin-right: auto` (`.discover__count`). The client-filtered tabs (Recently Added, Recommendations) show post-filter vs loaded — `"24 of 50 titles"`, collapsing to `"50 titles"` when no filter hides anything. The status region is always mounted (empty span while loading) so filter changes are announced.
- **Scroll reset (step 2)**: `window.scrollTo(0, 0)` — instant, because the window is the scroller (no page scroll container, no global smooth scroll on it). Fires on tab switch, on user filter changes (wrapped via `filtersChangeFor` in `discover.tsx`), and on URL-synced changes (Back/Forward, shared links) — never on `loadMore` appends.
- **Tab semantics (step 3) — decision: full APG tabs pattern.** The panels fit the pattern, so: roving tabindex (only the active tab is in the tab order), ArrowLeft/ArrowRight with wrap, Home/End, automatic activation on arrow. Every tab button carries `aria-controls` pointing at one shared `role="tabpanel"` wrapper (`#discover-tabpanel`, labelled by the active tab's button) rendered by the Discover page around the active tab's content. The tabpanel itself gets no `tabIndex` — its content contains focusable elements. The gated Letterboxd tab is the one deliberate deviation: arrows park focus on it but never activate it (activating would navigate away from Discover); Enter/Space/click still navigate to Profile → Integrations as before.
- **Gated-tab hint (step 4)**: an `aria-describedby`-referenced, visually hidden span ("Connect your Letterboxd account in Profile to enable this tab.") renders next to the tablist while gated. The hidden style is defined locally in `discover-tabs.scss` (`.discover-tabs__sr-only`) rather than reusing the app's `.sr-only` class: routes are lazy-loaded per chunk, and `.sr-only` currently lives only in `share-entity-modal.scss`, so the discover chunk can't count on it. (SignupForm has the same latent dependency — worth a future tidy-up task, not this one.)
- **Recently Added copy (step 5) — decision: TV support is in, at show granularity.** The spec asked for a plain statement of whether TV is absent by design; instead TV shows now appear (user decision: "I want only seasons to be visible on the homepage, not episodes"). The notice and empty state now say "movies and TV shows". Data reality behind the granularity: the Seerr catalog holds one entry per TV show (a repeated `mediaType:tmdbId` identity would break `normalizeMedia`), with a `seasons: {seasonNumber, status}[]` array and show-level `mediaAddedAt` only — there are no episode-level entries to collapse, and seasons carry no individual add dates. So "per-show cards, seasons visible in the show's season list" is the finest honest granularity; per-season cards would need a data source that doesn't exist. **Click-through caveat:** if Seerr's catalog omits `jellyfinMediaId`/`mediaAddedAt` for TV entries in practice, the selection filter drops them and the tab stays movies-only — if that happens, the filter needs a fallback (e.g. include TV entries with a valid tmdbId regardless of add date).
- **TV enrichment**: `useRecentlyAdded` branches per entry — `getTvDetails` for TV, mapped via a new `tvDetailsToDiscoverResult` (`name`/`original_name`/`first_air_date`, flagged `mediaType: "tv"`). `runtime` is deliberately NOT set for TV: `episode_run_time` is an episode length, not a movie runtime, and the Length filter then skips TV entries the same way it skips Recommendations. Dedupe key changed to `${mediaType}:${id}` (TMDB ids are not unique across movie/TV) in both the hook and `DiscoverResults`' React keys. TMDB genre ids are shared between movie and TV, so the genre filter works on TV entries unchanged; `matchesDiscoverFilters` needs no change (`release_date` = `first_air_date` drives the year/decade filters).
- **Renamed selector**: `getRecentlyAddedMovies` → `getRecentlyAddedMedia` (drops the movie-only filter; doc comment records why the list is show-granular by construction). Single consumer updated; `tests/seerrPlayback.test.ts` expectation now includes the TV fixture (`[2, 1, 3]`).
- **Tests**: `tests/discoverCorrectness.test.tsx` gained 5 (12 in file): TMDB count rendering + count tracking a filter change, tablist/roving-tabindex/arrow-key semantics + gated-tab `aria-describedby` hint, gated-tab click navigates to `/profile`, Recently Added includes TV + post-filter count, and scroll-reset on tab switch and filter change. Two fixture gotchas recorded there: the functions mock now reads a hoisted `mocks.seerrItems`, and the TmdbService mock gained `getMovieDetails`/`getTvDetails`. Also: `${1234.toLocaleString()}` inside a template literal is **invalid ECMAScript** (the tokenizer reads `1234.` as one numeric-literal token, then chokes on the identifier) — tests use `${(1234).toLocaleString()}`.
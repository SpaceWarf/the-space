---
title: Add Item modal UX polish
description: Rework the library AddItemModal — trending suggestions, richer search results (in-library badges, keyboard nav, load more, media-type filter), poster fallback, inline retry, stale-response guards, smoother view transitions, and a more scannable metadata layout.
status: done
---

# 006_add-item-modal-ux - the add-item modal feels finished

One job: make the library's AddItemModal (`src/features/library/components/AddItemModal/`) feel like a polished product surface instead of a bare search box — without changing what it saves or where.

## Scope additions (2026-12-10)

Three more items approved after the initial task write-up; they fold into the steps below:
- **Media-type filter chips** (All / Movies / TV) over search results — client-side filtering of `searchResults` in `SearchSection`.
- **Poster fallback** — placeholder tile when a result has no `poster_path` (currently `src=""` renders a broken-image icon).
- **Inline retry on failed search** — the error banner gets a "Try again" action that re-runs the last query.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task):
  - `src/features/library/components/AddItemModal/AddItemModal.tsx` — state, race guards, title, focus
  - `src/features/library/components/AddItemModal/SearchSection.tsx` — suggestions, badges, keyboard nav, load more
  - `src/features/library/components/AddItemModal/MetadataDisplay.tsx` — layout rework
  - `src/features/library/components/AddItemModal/ModalActions.tsx` — only if the new states require it
  - `src/features/library/styles/add-item-modal.scss` — all styling for the above (also remove any duplicated rule blocks found there)
  - `src/services/tmdb.ts` — one new method: trending suggestions for the empty state
  - `tests/addItemModal.test.tsx` — new Vitest test (pattern: `tests/addToRanking.test.tsx`)

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder. Do NOT touch `src/features/lists/` or `src/features/rankings/` — their modals are out of scope even though the patterns look similar.

## Process

1. **Stale-response guards** in `AddItemModal.tsx`: guard the debounced search effect and `handleItemSelect` so a slow earlier request can never overwrite a newer one (request-id ref or `AbortController` — pick one pattern and use it consistently). While in there, replace the hardcoded `500` debounce with `UI_CONSTANTS.SEARCH_DEBOUNCE_DELAY` for consistency with the lists modal.
2. **Trending empty state**: add `TmdbService.getTrending()` (TMDB `/trending/all/week`, mapped to `TmdbMultiSearchResult`) in `src/services/tmdb.ts`. When the search query is empty, `SearchSection` renders a grid of trending posters as tappable suggestions; tapping one runs the same selection path as a search result. Loading and failure states for this fetch must not block the search input.
3. **Search results context**: pass `existingItems` down to `SearchSection` and badge results whose `tmdbId` is already in the library (movies: any match; TV: match — badge wording should not imply season-level completeness). Add a media-type filter chip row (All / Movies / TV) above the results that client-side filters `searchResults`; the active chip state must survive new searches. Add keyboard navigation over the result list (ArrowUp/ArrowDown move a highlighted index, Enter selects; results are already buttons, keep them tabbable too). Add "load more": `TmdbService.search` already accepts a `page` param — append pages on demand, dedupe by `media_type`+`id`, and stop when `page >= total_pages`. Render a placeholder tile (icon on `$bg-tertiary`, no `<img>`) when a result has no `poster_path` instead of an empty `src`. Give the error banner a "Try again" button that re-runs the last query (retry state lives in `AddItemModal`, not the banner).
4. **View-transition polish**: make the modal title reflect the selected item (e.g. `Add {title} to Library`) via the existing `title` prop; move focus deliberately when the view swaps (focus the primary action on entering the detail view, back to the search input on Back); add a subtle fade/slide between search and detail views in the SCSS, gated by `prefers-reduced-motion`.
5. **Metadata layout rework** in `MetadataDisplay.tsx`: keep the data but improve scanability — visual rating (stars or a bar) instead of a bare number, genre pills (already styled, keep), a top-billed cast row using the existing `TmdbService.getCredits`, and collapse low-value sections (External IDs, Financials, Production Countries) behind a `<details>`/"More details" toggle so the primary info (title, overview, rating, genres, seasons) is what you see first.
6. Hard limits: no `any`, no non-null assertions, strict TypeScript, feature isolation — the library modal stays inside `src/features/library/` plus `src/services/` and `src/components/`. No Firestore shape changes.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person opens the Add Item modal in `npm run dev` and confirms: trending suggestions show before typing; search results badge library items, support arrow-key navigation, filter by media type, load more, and show a placeholder for missing posters; a failed search offers retry; typing quickly never shows stale results; selecting an item updates the title and lands focus on the action; metadata reads scannably with cast and collapsed extras. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
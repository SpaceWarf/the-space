---
title: Library browse UX batch
description: Add a result count, more group-by modes, and richer search to the Library page
status: active
---

# 013_library-browse-ux - browse the library, don't just filter it

One job: make the Library page easier to browse with a result count, additional group-by modes, and a search that matches more than titles.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (only if the task touches Firestore shapes)
- Working (this task): `src/pages/library/library.tsx`, `src/features/library/hooks/useLibraryGroups.ts`, `src/features/library/components/LibrarySections.tsx`, `src/components/view-controls/ViewControls.tsx`, `src/components/filters/SearchInput.tsx`, `src/features/library/hooks/useLibraryFilters.ts`, tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 012-library-filter-model (the filter-model refactor keeps the group-by and search changes from fighting positional-arg plumbing).

## Process

1. Result count: show "Showing X of Y items" above the library sections whenever any filter is active (Y = unfiltered library size). Keep it a plain text status region so screen readers announce updates.
2. More group-by modes: extend `GroupByMode` beyond `status | none` with genre, decade, and media type. Reuse the `useLibraryGroups` pattern for the new groupings; render each group with the existing `CollapsibleSection`. Keep the segmented control in `ViewControls` from overflowing on mobile — collapse extra modes into a menu if needed.
3. Richer search: match search text against title, genres, director/creator, and release year in addition to title. Keep it a case-insensitive substring/token match over client-side data; no new network calls. Document the matched fields in the search input's placeholder or a tooltip.
4. Persist the new group-by modes under the existing `space.library.groupBy` key; validate unknown/legacy values fall back to `status`.
5. Add or update tests under `tests/` for the new grouping modes, the search matching rules, and the count rendering. Run `npm test`.
6. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. No changes to the item data shape in Firestore.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: each group-by mode renders correct collapsible groups, search by genre and director finds items, and the count updates with filters. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.

## Notes (implementation record)

- Status: implemented; automated checks green (31 files / 176 tests, lint clean, tsc clean). Awaiting the person click-through in `npm run dev` before check.md is written.
- **Result count**: `library.tsx` renders `Showing X of Y items` (pluralized on Y) as a `role="status"` paragraph above the sections, only while a filter is active and the library is non-empty. X = filtered count, Y = unfiltered library size.
- **Group-by modes**: `GroupByMode` extended to `status | genre | decade | mediaType | none`. The mode list lives in `src/components/view-controls/groupBy.ts` (const array → derived union → `isGroupByMode` type guard) so type, toolbar, and validator stay in lockstep. `groupItemsBy` (pure, in `useLibraryGroups.ts`) produces ordered groups: genre alphabetical (multi-genre items appear in each group), decade numeric with trailing "Other", mediaType Movies/TV Shows. `LibrarySections` renders one `CollapsibleSection` per group for the new modes.
- **Mobile overflow decision**: the five segments wrap to a second row (`flex-wrap: wrap` on `.view-controls__segments`) instead of collapsing into a menu — every mode stays one tap away, no dropdown state or focus management needed. Recorded as a deliberate deviation from "collapse into a menu if needed" (the "if needed" escape hatch).
- **Validation**: persisted `space.library.groupBy` is validated through `isGroupByMode` in `useLibraryFilterState`; unknown/legacy values fall back to the page default (`status`). Saved-filter snapshots are validated the same way in `applySnapshotToLibraryFilterState`.
- **Richer search**: `itemMatchesSearchQuery` in `src/components/filters/predicates.ts` — whitespace-split tokens AND-ed across fields (title, genre names, director/creator, release year), case-insensitive substring per token. Shared derive means List Detail gets the same semantics for free. Placeholder now documents the matched fields (`LIBRARY_SEARCH_PLACEHOLDER`, passed via a new optional `searchPlaceholder` prop on `Filters`).
- **Tests**: `tests/libraryGrouping.test.ts` (5), `tests/librarySearch.test.ts` (6), `tests/libraryBrowseUx.test.tsx` (6 — count line, status region, genre sections render, bogus-preference fallback, placeholder text, segment labels).
- Behavior preserved: URL filter params, `space.library.sort`/`space.library.groupBy` keys, saved-filter snapshot shape, error strings, toasts. No Firestore shape changes.
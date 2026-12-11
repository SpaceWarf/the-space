---
title: Discover browsing UX
description: Result counts, scroll reset, tabpanel semantics, and accessibility polish for the Discover page
status: backlog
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
---
title: Homepage section UX decisions
description: Make Home section truncation and zero-count behavior deliberate instead of accidental
status: done
---

# 016_home-section-ux - truncation and empty sections, on purpose

One job: make the Home page's row truncation visible to users and decide deliberately how zero-count sections behave.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/features/home/components/HomeSections.tsx`, `src/features/home/components/HomeSection.tsx`, `src/features/home/components/AlmostCompletedCollections.tsx`, `src/pages/home/home.tsx`, tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 015-home-dedup (that task reshapes `HomeSection`'s internals; this task decides its UX contract on top).

## Process

1. Make truncation visible: "Currently Watching" is capped at 10 and "Recently Added" at 25 in `home.tsx`, with no indication beyond "View All". When a row is capped, surface the true total — e.g. the section badge reads "10 of 42", or the View All label reads "View All 42". Pass the uncapped count from the page into the section header.
2. Decide and implement zero-count section behavior: in `HomeSection.tsx` the wrap toggle and collapse button only render inside the `count > 0` fragment, so a zero-count section can never be collapsed — currently accidental, make it deliberate. Chosen behavior: sections with no content are hidden entirely by the parent (Current status quo for Currently Watching / Recently Added / Almost Completed), and `HomeSection` itself renders its header controls consistently regardless of count. Document the decision in the component's doc comment.
3. Keep the persisted wrap preference working (key scheme is 015's concern; only ensure this task's changes don't regress it).
4. Add or update tests under `tests/` for the badge/truncation rendering. Run `npm test`.
5. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. No new section types; this task is about the existing rows' UX contract.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person checks in `npm run dev` with a library over 25 items: capped rows communicate the true total, and section headers behave consistently at count 0 and above. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.

## Notes (implementation record)

- Status: implemented; automated checks green (31 files / 176 tests, lint clean, tsc clean). Awaiting the person check in `npm run dev` (needs a library over 25 items) before check.md is written.
- **Truncation made visible**: `home.tsx` computes the uncapped lists (`currentlyWatchingAll`, `recentlyAddedAll`) and passes the cap constants (`CURRENTLY_WATCHING_LIMIT = 10`, `RECENTLY_ADDED_LIMIT = 25`) plus the uncapped totals into `HomeSections` → `HomeSection`. The badge reads "10 of 42" only when `totalCount > count`; uncapped sections show the plain count.
  - **Reverted for Recently Added (user decision, 2026-12-13)**: the Recently Added badge shows only the displayed count again (no "of N"); `recentlyAddedTotal` was removed from the `HomeSections` prop chain. Currently Watching keeps the truncation badge; `HomeSection` still supports `totalCount`.
- **Zero-count contract (deliberate)**: `HomeSection`'s doc comment now records the contract — the parent hides empty sections entirely; the component's header controls (badge, wrap toggle, collapse) render consistently regardless of count. The `count > 0` guard around the header controls was removed; hiding empty sections remains the parent's job.
- **Wrap preference**: untouched key scheme (`home-section-${title}-wrap`); a test pins that the toggle still persists.
- **Tests**: `tests/homeSectionTruncation.test.tsx` (5 — "10 of 42" badge, plain count, totalCount == count not truncated, zero-count header contract, wrap persistence).
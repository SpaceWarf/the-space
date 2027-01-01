---
title: Collapse recipients' rankings by default
description: The ranking detail owner view hides the sharees' rankings panel by default, behind a toggle that opens it
status: done
---

# 030_collapse-recipient-rankings - sharees' rankings start collapsed

One job: on the ranking detail page, the owner's recipients'-rankings panel starts collapsed, with a toggle in the "My Ranking" header row that opens and closes it.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/pages/ranking-detail/ranking-detail.tsx`, `src/pages/ranking-detail/ranking-detail.scss`, `tests/hubBrowseUx.test.tsx`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Add an `isRecipientRankingsExpanded` state (default `false`) to `RankingDetail`. In the owner view (`isOwned && shareCount > 0`), gate the right panel (`RecipientRankingsTabs`) and the `--side-by-side` modifier on it, so a collapsed owner sees their own ranking full width.
2. Add a toggle button to the left panel's "My Ranking" header row (owner view only): horizontal chevron (left when closed / right when open) + "Open/Close recipients' rankings" label + count badge, `aria-expanded`, icon-only below `md` (matching `.detail-hero__action`'s responsive collapse). The recipient view (`isShared`) is unchanged — the sender's ranking stays visible.
3. Pin it in `tests/hubBrowseUx.test.tsx`: collapsed by default → toggle opens Alice's tab → collapses again; plus the toggle is absent when nothing is shared out. Run `npm run lint && npm test`.

## Outputs

- App changes land in `src/`, `api/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: opening a ranking you've shared shows your ranking full width with a "Recipients' rankings" toggle; toggling opens the side-by-side recipient tabs; a ranking shared with you is unchanged. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.

## Notes (implementation record)

- Implemented; automated checks green: lint clean (only the pre-existing SignupForm warning), 228 tests pass (36 files), `npm run build` (tsc strict + vite/scss) clean. Awaiting the person click-through before check.md is written.
- **Behavior**: owner view — `isRecipientRankingsExpanded` defaults to `false`; the right panel (`RecipientRankingsTabs`) and the `--side-by-side` layout render only while expanded, so collapsed the page matches the unshared layout (own ranking full width). Expanding restores the previous side-by-side view exactly. State is ephemeral per page load (matches the "collapsed by default" ask and the app's collapse-state convention: `HomeSection`, `CollapsibleSection`).
- **Toggle**: sits in the "My Ranking" header row (`.ranking-detail__panel-toggle`, pill styling mirroring `.detail-hero__action`, icon-only below `md` like the hero actions), `aria-expanded` + state-specific `aria-label`. The header row became a flex row; the recipient view's header (title only) is visually unchanged.
- **Toggle redesign (user feedback, two rounds)**: the first cut used a `fa-chevron-down` + static label — the user flagged that it "looks like a dropdown" (chevron-down is the app's universal dropdown/accordion cue: SortMenu, Dropdown, ExportMenu, CollapsibleSection). Round 2 swapped in directional arrows + a count badge; the user then asked for horizontal chevrons instead. **Final**: `fa-chevron-left` when closed / `fa-chevron-right` when open (drawer-handle language — pull out / push back), state-dependent label ("Open recipients' rankings" / "Close recipients' rankings"), and a `.ranking-detail__panel-toggle-badge` count mirroring `.detail-hero__action-badge` (same 99+ cap via `UI_CONSTANTS.BADGE_MAX_COUNT`; stays visible when the label hides on small screens). The chevron-down element and its rotation styles were removed. Test pins the state-dependent label + badge count.
- **Scope**: recipient view (`isShared`) untouched — the sender's read-only ranking still always shows. The recipient-rankings realtime subscription keeps running while collapsed (unchanged gating), so the panel is instant when opened.
- **Tests** (`tests/hubBrowseUx.test.tsx`): the `subscribeToRecipientRankings` mock now delivers a mutable `mocks.recipientRankings` fixture (reset in `afterEach`); new test pins collapse-by-default → toggle opens (Alice's tab appears) → collapses; the optimistic-reorder test gained an assertion that the toggle is absent when the share count is 0. File now has 17 tests.
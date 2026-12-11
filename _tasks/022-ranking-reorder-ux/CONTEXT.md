---
title: Ranking reordering and recipient UX
description: Optimistic reordering, recipient-copy discoverability, sync verification, orientation notice, and position deltas on the ranking detail page
status: backlog
---

# 022_ranking-reorder-ux - make reordering instant and recipients oriented

One job: fix the four rankings-specific problems that dedup can't reach — slow reordering, invisible recipient copies, the unverified parent→recipient sync path, and the unoriented side-by-side view.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (only if the task touches Firestore shapes): `../../_shared/data-model.md`
- Working (this task): `src/pages/ranking-detail/ranking-detail.tsx`, `src/pages/ranking-detail/hooks/useRankingDragDrop.ts`, `src/pages/ranking-detail/components/**`, `src/pages/rankings/rankings.tsx` (read — the `parentRankingId` filter lives here), `src/features/rankings/**` (read), `src/services/firestore.ts` (read), tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 015-home-dedup (shared membership/identity helpers must exist before this task changes reorder behavior).

## Process

1. Make reordering optimistic: every drag-drop/click mutation in `useRankingDragDrop` currently costs three round trips (`updateRanking` → `getRanking` → `refreshRankings`). The post-write read is redundant with the realtime cache — update local state first via the hook's existing `onRankingUpdate`, write, and reconcile only if the write fails (revert + error toast). Reordering should feel instant.
2. Decide where rankings shared *to* you live: the Rankings hub filters out anything with `parentRankingId`, so recipient copies are invisible except via deep link or notifications. Pick one — either surface them in the hub (visually distinguished, e.g. "from Alice") or make the deliberate invisibility explicit (e.g. a dedicated "Shared with you" section or a link from notifications) — and implement it. Note the decision in this task file.
3. Verify and test the parent→recipient sync path: trace how a recipient's copy updates when the owner reorders or edits theirs (realtime subscription? Cloud Function? client-side fan-out write?). Write a test under `tests/` covering at least the single-user-visible path (owner reorders → recipient sees new order), and document any multi-user concurrency caveat found (last-write-wins between owner and recipient reorders is a known Firestore pattern issue; if it bites, note it rather than solving it here).
4. Orient the side-by-side view: when `shareCount > 0` the page splits into "My Ranking" plus recipient panels with no explanation. Add a one-line notice orienting first-time viewers (the Discover recommendations tab already does this well — match its tone).
5. Show position deltas for recipients: when a sender reorders, indicate what moved in the recipient's view (e.g. ↑/↓ badge on the recipient's copy of each item, derived from comparing the two orderings — the realtime data is already present). Keep it derived, not stored.
6. Add or update tests under `tests/` for the optimistic reorder (step 1) and the sync path (step 3). Run `npm test`.
7. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. No new Firestore collections; this task works with the existing ranking/share-request shapes.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- The recipient-copies decision from step 2, recorded in this task file
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev` with two accounts: reordering a ranking feels instant (no visible lag), the recipient's copy updates and shows what moved, recipient copies have a discoverable home per the step-2 decision, and the side-by-side view explains itself. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
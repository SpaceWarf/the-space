---
title: DataProvider refactor
description: Collapse nine hand-wired data-source triples into one factory hook, unify listener lifecycles, and settle the render-gate policy
status: active
---

# 023_dataprovider-refactor - one pattern instead of nine

One job: shrink `DataProvider.tsx` (702 lines) to composition over a single reusable data-source hook, unify its three inconsistent listener lifecycles, and make the render gate a deliberate, documented decision.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/contexts/DataProvider.tsx`, `src/contexts/DataContext.ts` (or wherever the context type lives), `src/services/firestore.ts` (read — subscribe function signatures), tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 015-home-dedup (its shared-hook work in `src/hooks/` establishes the pattern and home this refactor extends; coordinate so the factory hook lands beside them).

## Process

1. Add a factory hook (e.g. `useLiveCollection` in `src/hooks/`): given a `subscribe(uid, onData)` function and the current user id, it owns the listener lifecycle in one effect — subscribe on user, unsubscribe in cleanup, clear data on logout. It returns `{ data, loaded }`. Replace all nine hand-wired `(data, setData, loaded)` + unsubscribe-ref + effect triples with calls to it. Target: DataProvider drops from ~700 lines to composition plus derived state.
2. Unify the listener lifecycle: today friend requests/share requests/saved filters clean up via effect returns, items/lists/rankings use manual ref bookkeeping split across two effects that can race on logout, and Seerr uses a session-ref + request-counter style. After step 1 the Firestore collections share one pattern; document the Seerr outlier (it is a fetch, not a listener — keep its session/refresh-guard logic but comment why it differs).
3. Fix the share-request churn: the lists and rankings listeners are torn down and re-subscribed every time `acceptedShareRequests` changes identity. Make the accepted-request filtering happen inside the merged snapshot callback (or memo the subscription inputs) so a share-request change does not re-subscribe two Firestore listeners app-wide.
4. Derive `loading` from the sources (`sources.some(s => !s.loaded)`) instead of a nine-clause boolean, and `useMemo` the context value object so consumers don't re-render on every unrelated state change.
5. Make the refresh functions honest: `refreshShareRequests` is an empty `if` block and `refreshItems`/`refreshLists`/`refreshRankings` are no-ops unless not-loaded. Either give each a real re-fetch where one exists (Seerr does) or remove it from the context type so callers discover the truth at compile time. Grep `src/` for every call site before deleting any.
6. Render-gate policy (decide with the owner before implementing): keep the all-or-nothing gate, or gate on identity + library only (`userData`, `items`) and let Seerr/share requests/notifications stream in with per-section loading states. The app already tolerates each source being empty or errored at every consumer, so the gate is the only thing that doesn't. Record the decision and its rationale at the bottom of this file.
7. Consolidate the logout reset: one effect keyed on `firebaseUser?.uid` instead of 13 `setState` calls scattered across two effects.
8. Behavior must be unchanged except where steps 3, 5, and 6 deliberately change it. Update or add tests under `tests/` (a test that mounts the provider with mocked Firestore subscriptions and asserts sources load independently would earn its keep). Run `npm test`.
9. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. The public `DataContext` shape may only shrink (step 5), never gain requirements that force page rewrites.

## Outputs

- App changes land in `src/`, `tests/` (the product lives in the app tree, not here)
- The render-gate decision and rationale, recorded at the bottom of this task file (step 6)
- `check.md` beside this file, written by the Check below if it is not a person

## Notes (implementation log)

- Factory hook: `src/hooks/useLiveCollection.ts` (exported from the `src/hooks/` barrel). One effect owns the listener lifecycle: subscribe when a user id appears, unsubscribe in cleanup, clear data + `loaded` on logout. Optional `subscriptionKey` re-subscribes when a content-derived input changes. DataProvider's seven snapshot triples (items, lists, rankings, friend requests, share requests, notifications, saved filters) are now one hook call each; allUsers and Seerr remain fetch-backed (Seerr keeps its session-ref + request-counter guards, documented as the deliberate outlier). DataProvider: 702 → 460 lines.
- Share-request churn (step 3): the accepted-share-request filter is memoized and keyed by content (sorted accepted-request ids joined). An unrelated share-request change (a denial, another user's pending request, a same-content snapshot) no longer tears down the lists/rankings listeners; only an actual change to the accepted set re-subscribes, which the service requires (it opens document listeners for shared ids at subscribe time). The lists/rankings listeners also stay share-gated (start once the share-request snapshot arrives), matching the old `shareRequestsLoaded` behavior.
- Refresh functions (step 5): `refreshShareRequests` removed from `DataContextProps` and the default context (it was an empty if-block with zero call sites — grep confirmed). `refreshItems`/`refreshLists`/`refreshRankings` are now unconditional documented no-ops: the old conditional (`if (!loaded) setup listener`) existed to paper over the effect races this refactor removes — the factory hook guarantees the listener exists whenever a user is present. Context shape shrank by exactly one member; no page rewrites forced.
- Render gate (step 6): owner decision — **gate on identity + library only**. `loading` is now `!allUsersLoaded || !itemsCollection.loaded`. Seerr, share requests, friend requests, notifications, and saved filters stream in after first paint; every consumer already tolerates each source being empty or errored. The all-or-nothing nine-clause gate is gone by design. Full rationale at the bottom of this file.
- Logout reset (step 7): one effect keyed on `firebaseUser?.uid` clears every fetch-backed/derived state (allUsers, Seerr, error, media version, import-notification bookkeeping, session refs); the live collections clear themselves inside `useLiveCollection`. Account switching gets the same path via the userId-keyed effects.
- Tests: `tests/dataProvider.test.tsx` (4 tests) mounts the provider with mocked subscriptions and asserts: the gate opens on identity + library while Seerr is still pending; share-request changes only re-subscribe lists/rankings when the accepted set actually changes; logout clears every source and fires each live unsubscribe exactly once; account switching re-subscribes with the new user id. Full suite: 27 files / 154 tests passing; lint clean (only the pre-existing SignupForm warning); `tsc -b` clean.
- Pending: manual click-through (login, logout, account switching; Firestore emulator or devtools network tab for leaked listeners) before check.md is written.

## Check

`npm run lint && npm test` passes, `DataProvider.tsx` is dramatically smaller (composition, not nine hand-wired sources), and a person clicks through in `npm run dev`: login, logout, and account switching leave no stale data or leaked listeners (verify in the Firestore emulator or devtools network tab), and the app behaves identically to before except for the deliberate changes. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.

## Decision record: render-gate policy (step 6)

**Decision (owner, asked during the Batch C run): gate on identity + library only.** The app renders as soon as `allUsersLoaded && itemsCollection.loaded`; Seerr, share requests, friend requests, notifications, and saved filters stream in afterwards.

**Rationale:** every consumer already tolerates its source being empty or errored (the old gate was the only all-or-nothing element in the app), so the nine-clause `loading` boolean made first paint wait on the slowest source — a slow or down Seerr held the entire app behind a spinner. Gating on identity + library gives the fastest safe first paint: the two things a page cannot render without (who am I, what is in my library) are exactly the two the gate now requires. The deliberate behavior change: on a cold load, sections backed by Seerr/share requests/notifications may briefly render their empty states before their data arrives. This is the same transient-empty-state contract every consumer already handles for the errored case.

**Implementation:** `loading` is derived (`!allUsersLoaded || !itemsCollection.loaded`) instead of a nine-clause boolean; the per-source `*Loaded` flags remain in the context for consumers that want per-section loading states.
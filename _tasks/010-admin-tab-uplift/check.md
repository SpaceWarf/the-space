pass

`npm run lint` — 0 errors (1 pre-existing warning in `src/features/signup/components/SignupForm.tsx`, untouched by this task).
`npm test` — 19 files, 105 tests passed, including the 7 new tests in `tests/adminTabUplift.test.tsx` (MediaRow poster/title/type/year + placeholder + action slot, ManageItemLockSection debounce + race guard + select-loads-lock-info, AdminLockedItemsSection unlock + library-item preference, ProfileForm admin tab shows the three remaining tools and no orphaned-downloads card). `tests/seerrOrphans.test.tsx` was deleted with the feature it covered.
`npx tsc -b` — clean (extra check beyond the task's Check).
`npm --prefix functions test` — 34/38 pass. The 4 failures (`index.test.js` webhook diagnostics x3, `mediaRequests.test.js` parseAvailabilityEvent x1) are **pre-existing on `main`** — verified identical via `git stash` against the committed tree — and cover the Seerr availability-webhook/event-parsing code, which this task does not touch. They are unrelated to the orphan-cleanup deprecation; the orphan-rejection test was updated to expect `invalid-argument` and passes. Flagged for separate triage; not introduced or worsened by this task.

Human click-through of the Admin tab in `npm run dev` (signed in as admin) is still pending (user review).
pass

`npm run lint` — 0 errors (1 pre-existing warning in `src/features/signup/components/SignupForm.tsx`, untouched by this task).
`npm test` — 19 files, 100 tests passed, including the 14 new tests in `tests/friendsSharingUi.test.tsx` (UserRow initials + deterministic avatar color, skeleton loading, CodeChip clipboard copy, FriendsSection status pills + count headers + empty-state CTA focus + accept/cancel service calls, AddFriendSection aria-live error banner + code search, ActiveShares/PendingShareRequests counts + service calls, ProfileTabs badge counts + zero-hidden badges + arrow-key roving tabindex).
`npx tsc -b` — clean (extra check beyond the task's Check).

Human click-through of the Friends and Sharing tabs in `npm run dev` is still pending (user review).
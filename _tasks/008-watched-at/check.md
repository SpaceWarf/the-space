pass

`npm run lint` — 0 errors (1 pre-existing warning in `src/features/signup/components/SignupForm.tsx`, untouched by this task).
`npm test` — 18 files, 85 tests passed, including the 6 tests in `tests/watchedAt.test.ts` (updateItem transition stamping, no re-stamp when already watched, createItem stamping for watched vs to_watch, migration backfill of `watchedAt = updatedAt` with skip-if-present, migration no-op idempotency) and 29 tests in `tests/libraryStats.test.ts` (stats selectors now prefer `watchedAt` over `updatedAt`, with fallback coverage).
`npx tsc -b` — clean (extra check beyond the task's Check).
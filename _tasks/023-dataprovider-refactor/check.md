pass

Automated check (2026-12-13): `npm run lint` 0 errors (1 pre-existing SignupForm.tsx warning, unrelated) and `npx vitest run` green — 33 files / 197 tests. `DataProvider.tsx` is composition-based (sanctioned cross-cutting hooks in `src/hooks/`), not nine hand-wired sources.

Manual click-through (2026-12-13, user confirmed): login, logout, and account switching leave no stale data or leaked listeners, and the app behaves identically to before except for the deliberate changes.
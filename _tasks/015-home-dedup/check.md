pass

Automated check (2026-12-13): `npm run lint` 0 errors (1 pre-existing SignupForm.tsx warning, unrelated) and `npx vitest run` green — 33 files / 197 tests. The identity check (tmdbId + seasonNumber) lives only in the shared hook; no page file carries an inline copy.

Manual click-through (2026-12-13, user confirmed): home, library, list detail, and ranking detail offer identical poster actions (status, add-to-list, add-to-ranking, delete, add-to-library); the collection and ranking hub cards behave identically to their detail pages.
pass

Automated check (2026-12-13): `npm run lint` 0 errors (1 pre-existing SignupForm.tsx warning, unrelated) and `npx vitest run` green — 33 files / 197 tests, including `tests/hubBrowseUx.test.tsx` (hub search/sort, instant delete, origin chips).

Manual click-through (2026-12-13, user confirmed): both hubs' searches survive reload and Back/Forward (collections search also finds by item title), hub sorting switches to recently-updated and persists, the delete modals open instantly, the list-detail header shows progress, and both not-found states offer a way home.
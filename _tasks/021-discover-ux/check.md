pass

Automated check (2026-12-13): `npm run lint` 0 errors (1 pre-existing SignupForm.tsx warning, unrelated) and `npx vitest run` green — 33 files / 197 tests, including `tests/discoverUx.test.tsx`.

Manual click-through (2026-12-13, user confirmed): counts appear and update with filters, switching tabs or filters never leaves the user mid-page, and a screen reader announces the tabs and the Letterboxd tab's disabled state. The Seerr TV-entry caveat (Recently Added tab staying movies-only if Seerr omits `jellyfinMediaId`/`mediaAddedAt`) was checked live with no issue.
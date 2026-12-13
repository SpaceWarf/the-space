pass

Automated check (2026-12-13): `npm run lint` 0 errors (1 pre-existing SignupForm.tsx warning, unrelated) and `npx vitest run` green — 33 files / 197 tests, including `tests/rankingSync.test.ts` and the optimistic-reorder tests in `tests/hubBrowseUx.test.tsx`.

Manual click-through (2026-12-13, user confirmed, two accounts): reordering a ranking feels instant (no visible lag), the recipient's copy updates membership (order does not follow — the membership-only sync semantics were confirmed as the intended behavior), recipient copies surface in the hub with the "from Alice" origin chip, and the side-by-side view explains itself via the orientation notice.
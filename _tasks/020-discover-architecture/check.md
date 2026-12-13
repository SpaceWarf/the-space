pass

Automated check (2026-12-13): `npm run lint` 0 errors (1 pre-existing SignupForm.tsx warning, unrelated) and `npx vitest run` green — 33 files / 197 tests, including `tests/filterPredicates.test.ts` and `tests/filterPanel.test.tsx`.

Manual click-through (2026-12-13, user confirmed): every Discover tab's filter panel expands/collapses and resets identically to the Library's, sort choices persist across reloads on all four tabs, and filtering behaves the same whether it runs client-side or against TMDB.
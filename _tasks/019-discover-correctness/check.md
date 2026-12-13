pass

Automated check (2026-12-11): `npm run lint` clean (1 pre-existing SignupForm.tsx warning, not this task) and `npm test` green — `tests/discoverCorrectness.test.tsx` covers URL→TMDB query, tab-param routing, Back/Forward round-trip, genre OR semantics, and the sentinel/empty-state fixes. All seven Process fixes landed in `src/`.

Manual click-through (2026-12-11, user confirmed on return from nap): filters survive reload and Back/Forward on every tab, shared filtered link reproduces the view, genre semantics match the Library, infinite scroll never dead-ends.

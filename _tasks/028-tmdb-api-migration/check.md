pass

- `npm run lint`: 0 errors (1 pre-existing warning, untouched)
- `npm test`: 224 frontend tests passed (36 files)
- `npm --prefix api test`: 65 API tests passed (20 new in `api/test/tmdb.test.ts`); API `tsc --noEmit`: clean
- `npm run build`: succeeds; bundle proof — no TMDB JWT and no `api.themoviedb.org` in `dist/assets/*.js`, all `/tmdb/*` paths present instead
- `git diff src/services/tmdb.ts` confirmed transport-only changes (axios → `apiFetch`); exported signatures and pure logic untouched
- Live probes (local server + minted Firebase ID token): trending, genres, search/multi, search/person, movie & TV details, IMDB find, movie & TV discover all 200; pipe-joined `with_cast` and `vote_average.gte=10` accepted; unknown query keys rejected 400
- Person-run Check satisfied by the user: API redeployed at `https://api.the-space.tv` (routes confirmed live via prod probe), frontend redeployed, Discover search / add-item modal / posters confirmed working

Notes:

- Four validator bugs found and fixed during the port: `PIPE_ID_LIST` regex (pipe-joined cast ids), `vote_average.gte` rejecting `"10"`, `include_adult` dropped for TV discover, missing `TMDB_ACCESS_TOKEN` mapping to the `unavailable` (503) envelope instead of 400
- Dev routing decision (Process step 4): no Vite proxy change — the frontend uses `VITE_API_URL` (set to `https://api.the-space.tv` in `.env`), which covers `/tmdb/*` in dev exactly as it already covers `/seerr/*` and `/letterboxd/*`; the `/api` proxy entry stays untouched
- Env surface: `VITE_ENV_TMDB_ACCESS_TOKEN` removed from `.env.example`; `TMDB_ACCESS_TOKEN` documented in `.env.example`, root `README.md`, and `api/README.md` (env table + routes table)

Commits on `feature/026-custom-api-backend`: `11e19a9` (migration), `c19a7ac` (README routes table).

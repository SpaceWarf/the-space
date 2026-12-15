pass

- `npm run lint`: 0 errors (1 pre-existing warning, untouched)
- `npm test`: 224 frontend tests passed (36 files)
- `npm --prefix api test`: 45 API tests passed; `npm --prefix api typecheck`: clean
- `npm run build`: succeeds; production bundle inlines `VITE_*` values
- Live probes: unauth `/seerr/media` → 401 envelope; wrong webhook secret → 401; real Firebase ID token (minted via the service-account secret) → 200 with the live Seerr catalog (658 items)
- Person-run Check satisfied by the user: API deployed at `https://api.the-space.tv`, frontend deployed, feature confirmed working in prod

Scope delivered beyond the original Check:

- Config pivoted from Firebase Secret Manager back to a single gitignored root `.env` (Node `--env-file`, no loader scripts) — Secret Manager values were exported to `.env` first, so nothing was lost
- `/api` route prefix stripped; API serves unprefixed routes (`/seerr/*`, `/letterboxd/*`); Vite dev proxy rewrites `/api/*` → `/*`
- Fixed a latent auth bug found during live testing: `firebase-admin` was initialized lazily, so every authed route failed with `app/no-app` on a cold start; `initAdmin()` now runs at server startup
- `functions/` deleted; `_archive/squad/` removed; docs updated (README, api/README, AGENTS.md, _shared/, task records)

Commits on `feature/026-custom-api-backend`: `a025bda` (migration), `6657406` (ESM/`.js` import fix + loader resilience), `8ae2292` (loader diagnostics), `289a0e8` (.env pivot), `9418b85` (prefix strip).

Follow-up for 027: Seerr webhook URL must point at `https://api.the-space.tv/seerr/webhook`; `SONARR_API_URL`/`SONARR_API_KEY` remain unset until season-scoped deletion lands.
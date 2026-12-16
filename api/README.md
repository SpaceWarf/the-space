# the-space API

Self-hosted Fastify backend that replaces the Firebase Cloud Functions. TypeScript, strict, Node `--test` tests.

## Commands

| Task | Command |
|---|---|
| Dev (watch, tsx) | `npm run dev` |
| Type-check | `npm run typecheck` |
| Tests (Node `--test`) | `npm test` |
| Production build | `npm run build` |
| Run built server | `npm start` |

`dev` and `start` load the repo-root `.env` with Node's built-in `--env-file=../.env` flag (see Environment below). No loader scripts, no Firebase CLI needed at runtime.

## Routes

| Route | Auth | Replaces |
|---|---|---|
| `GET /seerr/media` | Firebase ID token | `getMediaDataV2` callable |
| `GET /seerr/media/:mediaType/:tmdbId` | Firebase ID token | (new) |
| `POST /seerr/media/:mediaType/:tmdbId/requests` | Firebase ID token | `requestMedia` callable |
| `DELETE /seerr/media/:mediaType/:tmdbId/file` | Firebase ID token | `deleteSeerrMedia` callable |
| `GET /sonarr/availability` | Firebase ID token | (new: per-season TV download availability) |
| `POST /seerr/webhook` | `X-Webhook-Secret` header | `seerrAvailabilityWebhook` |
| `GET /letterboxd/:username/rss` | Firebase ID token | `getLetterboxdRss` callable |
| `GET /tmdb/trending` · `/tmdb/genres/:type` | Firebase ID token | browser-side TMDB catalog |
| `GET /tmdb/discover/movie` · `/tmdb/discover/tv` | Firebase ID token | browser-side TMDB discover |
| `GET /tmdb/search/movie` · `/tmdb/search/multi` · `/tmdb/search/person` | Firebase ID token | browser-side TMDB search |
| `GET /tmdb/movie/:tmdbId` · `/tmdb/tv/:tmdbId` (+ `/credits`, movie `/recommendations`, `/similar`) | Firebase ID token | browser-side TMDB details |
| `GET /tmdb/find/imdb/:imdbId` | Firebase ID token | browser-side TMDB lookup |

Errors use one envelope — `{ error: { code, message } }` — with codes mirroring the old HttpsError codes (`unauthenticated`, `invalid-argument`, `permission-denied`, `failed-precondition`, `unavailable`), so the frontend's error handling keeps working.

Season-scoped TV deletion: `DELETE /seerr/media/tv/:tmdbId/file` accepts an optional `seasons` query param (comma-separated season numbers). When present, the API deletes exactly those seasons in Sonarr — unmonitoring the season's episodes and clearing their season-level monitor flag first, then removing their files — instead of calling Seerr's all-files delete. Because that path bypasses Seerr, the API then triggers Seerr's `sonarr-scan` and `availability-sync` jobs (`POST /api/v1/settings/jobs/{jobId}/run`) so Seerr re-reads Sonarr's state and re-checks availability immediately; the triggers are best-effort (a failure is logged, never fails the deletion). `GET /sonarr/availability` returns `{ sonarr: { items: [{ tmdbId, seasons }], error } }`, the per-season download truth for TV cards.

## Environment

All configuration lives in one gitignored `.env` at the repo root (shape documented in `.env.example`). The API's npm scripts load it with Node's built-in `--env-file` flag — no dotenv dependency. Plain environment variables still work and take precedence, so a deployment can supply values via systemd/pm2/docker env config instead of the file.

**On a server**, copy the `.env` to the host (e.g. `/etc/the-space/.env`, mode 600) and run the API from a checkout there, or inject the same values as plain environment variables through your process manager (systemd `Environment=`/`EnvironmentFile=`) — both work; plain env wins.

| Variable | Source | Purpose |
|---|---|---|
| `SEERR_API_URL` | secret or env | Seerr base URL, without `/api/v1` |
| `SEERR_API_KEY` | secret | Seerr API key (server-side only) |
| `SEERR_WEBHOOK_SECRET` | secret | Shared secret verified on `POST /seerr/webhook` |
| `TMDB_ACCESS_TOKEN` | secret | TMDB v3 access token used by the `/tmdb/*` routes (server-side only) |
| `FIREBASE_SERVICE_ACCOUNT` | secret or env | Inline JSON or path to the service account key used to verify ID tokens and access Firestore. When unset, ambient application default credentials are used. Grants full Firestore admin access — restrict access to the API host and rotate on a schedule. |
| `SONARR_API_URL` | secret or env | Sonarr base URL (task 029: season indicators + season-scoped deletion) |
| `SONARR_API_KEY` | secret | Sonarr API key |
| `CORS_ORIGINS` | env | Comma-separated allowed origins (default: reflect request origin) |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW` | env | Per-IP rate limit (default 120/minute) |
| `PORT` | env | Listen port (default 3000) |

## Architecture

- `src/index.ts` — Fastify instance, routes, dependency-injection seams for tests
- `src/auth.ts` — Firebase ID token verification
- `src/errors.ts` — error envelope + HttpsError-compatible codes
- `src/config.ts` — environment-backed configuration
- `src/seerr.ts` — Seerr API client (ported from the old `functions/seerr.js`)
- `src/tmdb.ts` — TMDB client + strict query validators for `/tmdb/*`
- `src/sonarr.ts` — Sonarr API client: per-season availability + season-scoped deletion (task 029)
- `src/media-requests.ts` — Firestore transaction logic (ported from `functions/mediaRequests.js`)
- `src/letterboxd.ts` — Letterboxd RSS proxy
- `src/diagnostics.ts` — webhook body diagnostics with credential redaction
- `src/clients.ts` — mutable seam over the Seerr/Sonarr clients for tests

Tests use Fastify `inject` and swap the `clients` seam / `buildServer` overrides — no supertest, no network.
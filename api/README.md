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

`dev` and `start` run through the repo-root `scripts/with-secrets.mjs`, which pulls the secret values from Firebase Secret Manager (see Environment below) and injects them into the server's environment. No `.env` file is needed.

## Routes

| Route | Auth | Replaces |
|---|---|---|
| `GET /api/seerr/media` | Firebase ID token | `getMediaDataV2` callable |
| `GET /api/seerr/media/:mediaType/:tmdbId` | Firebase ID token | (new) |
| `POST /api/seerr/media/:mediaType/:tmdbId/requests` | Firebase ID token | `requestMedia` callable |
| `DELETE /api/seerr/media/:mediaType/:tmdbId/file` | Firebase ID token | `deleteSeerrMedia` callable |
| `POST /api/seerr/webhook` | `X-Webhook-Secret` header | `seerrAvailabilityWebhook` |
| `GET /api/letterboxd/:username/rss` | Firebase ID token | `getLetterboxdRss` callable |

Errors use one envelope — `{ error: { code, message } }` — with codes mirroring the old HttpsError codes (`unauthenticated`, `invalid-argument`, `permission-denied`, `failed-precondition`, `unavailable`), so the frontend's error handling keeps working.

## Environment

Secrets live in Firebase Secret Manager — the same store the retired Cloud Functions used. Set them once with the Firebase CLI (requires authentication and the project's `.firebaserc`):

```bash
firebase functions:secrets:set SEERR_API_KEY
firebase functions:secrets:set SEERR_WEBHOOK_SECRET
firebase functions:secrets:set SONARR_API_KEY
firebase functions:secrets:set FIREBASE_SERVICE_ACCOUNT   # optional; see below
```

`scripts/with-secrets.mjs` reads each with `firebase functions:secrets:access` at startup and injects it into the environment. Plain environment variables still work and take precedence over what the CLI returns, so a deployment can also supply them via systemd/pm2/docker env config.

**On a headless server**, authenticate the CLI with a service-account key instead of `firebase login`: set `GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json` (persist it in your process manager, e.g. systemd `Environment=`). The service account needs to read Secret Manager — the project's Editor role covers it.

| Variable | Source | Purpose |
|---|---|---|
| `SEERR_API_URL` | secret or env | Seerr base URL, without `/api/v1` |
| `SEERR_API_KEY` | secret | Seerr API key (server-side only) |
| `SEERR_WEBHOOK_SECRET` | secret | Shared secret verified on `POST /api/seerr/webhook` |
| `FIREBASE_SERVICE_ACCOUNT` | secret or env | Inline JSON or path to the service account key used to verify ID tokens and access Firestore. When unset, ambient application default credentials are used. Grants full Firestore admin access — restrict access to the API host and rotate on a schedule. |
| `SONARR_API_URL` | secret or env | Sonarr base URL (task 027: season-scoped deletion) |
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
- `src/sonarr.ts` — Sonarr API client (scaffold for task 027)
- `src/media-requests.ts` — Firestore transaction logic (ported from `functions/mediaRequests.js`)
- `src/letterboxd.ts` — Letterboxd RSS proxy
- `src/diagnostics.ts` — webhook body diagnostics with credential redaction
- `src/clients.ts` — mutable seam over the Seerr client for tests

Tests use Fastify `inject` and swap the `clients` seam / `buildServer` overrides — no supertest, no network.
---
title: Custom API backend + migration
description: Replace all Firebase Cloud Functions with a self-hosted TypeScript Fastify API in the new `api/` directory
status: active
---

# 026_custom-api-backend - Replace all Firebase Functions with a TypeScript Fastify API

One job: Build a self-hosted TypeScript Fastify API in a new `api/` directory (sibling of `functions/`, own `package.json`), with a standard CRUD route shape grouped per backend service (`/seerr/*`, `/letterboxd/*`, later `/api/sonarr/*`), replacing all five Firebase Cloud Functions. Delete the entire `functions/` directory.

Decisions (locked): TypeScript for the API; `api/` lives in this repo (not a separate repo); Fastify; standard CRUD routes grouped per backend service.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (only if the task touches Firestore shapes)
- Working (this task): 
  - `api/` (new directory) — the TypeScript Fastify backend API, own `package.json` + `tsconfig.json`
  - `api/src/index.ts` — main API server (Fastify instance, route registration, graceful shutdown)
  - `api/src/seerr.ts` — Seerr API client (ported from `functions/seerr.js`)
  - `api/src/sonarr.ts` — Sonarr API client (new; used by task 027, scaffold here)
  - `api/src/media-requests.ts` — Firestore transaction logic (ported from `functions/mediaRequests.js`)
  - `api/src/auth.ts` — Firebase auth token validation (Fastify preHandler hook)
  - `api/src/letterboxd.ts` — Letterboxd RSS proxy logic (ported from `functions/index.js`)
  - `api/src/errors.ts` — error envelope + HttpsError-compatible error codes
  - `api/test/` (new) — API tests using Fastify `inject` + Node `--test`
  - `src/services/seerr.ts` — update to call the new API instead of Firebase Functions
  - `src/services/functions.ts` — update to call the new API
  - `src/services/letterboxd.ts` — update to call the new API
  - `functions/` — delete entire directory after migration
  - `vite.config.ts` — add dev-server proxy `/api` → `http://localhost:3000` (rewrite strips the prefix; the API serves unprefixed routes)
  - `README.md`, `_shared/workflows.md`, `AGENTS.md` — document the new `api/` commands and structure

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. **Set up the API project**: Create `api/` with `package.json` (dependencies: `fastify`, `@fastify/cors`, `@fastify/rate-limit`, `firebase-admin`, `axios`; dev: `typescript`, `tsx`, `@types/node`) and `tsconfig.json` (strict, matching the frontend's TS rules). Scripts: `dev` (tsx watch), `build` (tsc), `start` (node dist), `test` (node --test).

2. **Error envelope**: Create `api/src/errors.ts` with one error shape — `{ error: { code, message } }` — using codes that mirror the HttpsError codes the frontend already handles (`unauthenticated`, `invalid-argument`, `failed-precondition`, `unavailable`, `permission-denied`). Map Fastify errors to it via an error handler so `src/utils/errorHandler.ts` keeps working with minimal changes.

3. **Auth hook**: Create `api/src/auth.ts` — a Fastify `preHandler` hook that validates the Firebase ID token from the `Authorization: Bearer <token>` header via `firebase-admin.auth().verifyIdToken()`. The API initializes `firebase-admin` with a **service account key** (new secret: `FIREBASE_SERVICE_ACCOUNT` env or JSON file path) — document rotation.

4. **Seerr client**: Port `functions/seerr.js` to `api/src/seerr.ts` (TypeScript, strict types, no `any`), using `SEERR_API_KEY` from the environment.

5. **Sonarr client**: Create `api/src/sonarr.ts` with configuration (`SONARR_API_URL`, `SONARR_API_KEY` from env) and `deleteSeason(tvdbId, seasonNumber)` (task 027 consumes it; scaffold + unit tests here).

6. **Media requests logic**: Port `functions/mediaRequests.js` to `api/src/media-requests.ts`, keeping the Firestore transaction logic (import_requests subscriptions, operation lease, delete locks) intact.

7. **Letterboxd logic**: Port the Letterboxd RSS proxy (redirect validation, size limits) from `functions/index.js` to `api/src/letterboxd.ts`.

8. **API routes** (standard CRUD shape, grouped per backend service): `api/src/index.ts` registers:
   - `GET /seerr/media` — list the Seerr catalog (replaces `getMediaDataV2`; one bulk list call, same response shape `{ seerr: { items, error } }` so the frontend transport swap is pure)
   - `GET /seerr/media/:id` — single media detail (new)
   - `POST /seerr/media/:id/requests` — request media (replaces `requestMedia`)
   - `DELETE /seerr/media/:id/file` — delete files (replaces `deleteSeerrMedia`)
   - `POST /seerr/webhook` — replaces `seerrAvailabilityWebhook`; no Firebase auth (Seerr can't send a token), but verify a shared webhook secret (`SEERR_WEBHOOK_SECRET`, sent as a header Caddy injects or configured in Seerr's webhook settings)
   - `GET /letterboxd/:username/rss` — replaces `getLetterboxdRss`
   - All routes except the webhook use the auth hook
   - Body validation via Fastify JSON schemas per route, preserving the strict shape checks the callables had (`additionalProperties: false`, integer bounds)
   - `@fastify/rate-limit` on the Seerr and Letterboxd routes (per-IP, generous) and on the webhook
   - `@fastify/cors` restricted to the app's origin(s)
   - Graceful shutdown: close Fastify on SIGTERM/SIGINT

9. **Frontend transport swap**: Update `src/services/seerr.ts`, `src/services/functions.ts`, and `src/services/letterboxd.ts` to fetch the new API endpoints (Bearer token from the current Firebase user) instead of `httpsCallable`. Keep response shapes identical so consuming components don't change. Add the API base URL to the frontend env/config (`VITE_API_URL`, defaulting to same-origin — the dev proxy maps `/api/*` to the API's unprefixed routes).

10. **Vite dev proxy**: Add `server.proxy` in `vite.config.ts` mapping `/api` → `http://localhost:3000` (with a rewrite stripping the prefix) so dev needs no CORS.

11. **Tests**: Port `functions/seerr.test.js` and `functions/mediaRequests.test.js` to `api/test/` using Fastify `inject` + Node `--test` (no supertest needed). Add `api/test/letterboxd.test.ts` and webhook-secret tests.

12. **Delete functions**: Remove the entire `functions/` directory once the API passes its Check. Remove the functions deploy step from `package.json` scripts if present.

13. **Deployment + docs**: Document running the API (systemd service or `pm2`/`docker`, behind the existing Caddy proxy at `request.the-space.tv`), the env vars (`SEERR_API_KEY`, `SONARR_API_URL`, `SONARR_API_KEY`, `SEERR_WEBHOOK_SECRET`, `FIREBASE_SERVICE_ACCOUNT`), and the Caddy snippet proxying `/api/*` to the API. Update `README.md`, `_shared/workflows.md` (new command rows: `npm --prefix api dev`, `npm --prefix api test`), and `AGENTS.md` (source map gains `api/`).

14. **Seerr webhook configuration**: Update Seerr's webhook settings to point at `https://request.the-space.tv/seerr/webhook` (documented in README).

15. **Commands**: Run `npm run lint`, `npm test` from the workspace root, and `npm --prefix api test` for API tests.

16. Hard limits: no `any` types, strict TypeScript on both sides, feature isolation — see architecture.md, do not restate here.

## Outputs

- New `api/` directory: TypeScript Fastify backend with tests
- Updated `src/services/` transport (fetch instead of httpsCallable)
- Deleted `functions/` directory
- Updated docs (`README.md`, `_shared/workflows.md`, `AGENTS.md`)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

A person runs the API locally (`npm --prefix api dev`), then runs the app (`npm run dev`). The person confirms that: (1) the Library page loads Seerr media data, (2) clicking the download button on a movie submits a request, (3) deleting a movie's files works, (4) the Letterboxd RSS feed loads in the app, (5) `functions/` is gone and `npm run lint && npm test && npm --prefix api test` all pass. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
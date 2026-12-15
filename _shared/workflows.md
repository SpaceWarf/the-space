# Workflows - commands, environment, deployment

## Commands (run from the workspace root)

| Task | Command |
|---|---|
| Dev server (auto-opens browser) | `npm run dev` |
| Lint | `npm run lint` |
| Frontend tests (Vitest) | `npm test` |
| API tests (Node `--test`) | `npm --prefix api test` |
| Type-check + production build | `npm run build` |
| Deploy hosting | `npm run deploy` (builds, then `firebase deploy --only hosting`) |
| Check every link and input path | `python -I _tools/links.py` |
| Rebuild the task index | `python -I _tools/index.py _tasks` |

## Environment

There are no `.env` files: every configuration value lives in Firebase Secret Manager, fetched at command start by `scripts/with-secrets.mjs` (see `api/README.md` for the full list). Plain environment variables override Secret Manager values.

The API's secrets (`SEERR_API_KEY`, `SEERR_WEBHOOK_SECRET`, `FIREBASE_SERVICE_ACCOUNT`, Sonarr credentials) live in Firebase Secret Manager — the same store the old Cloud Functions used. `npm --prefix api dev` / `npm --prefix api start` pull them via `api/scripts/with-secrets.mjs`; see `api/README.md`.

## Deployment

- Firebase project: `the-space-movie-app` (`.firebaserc`).
- The self-hosted API (`api/`) replaces the old Cloud Functions. Key routes (auth required): `GET /api/seerr/media`, `POST /api/seerr/media/:mediaType/:tmdbId/requests`, `DELETE /api/seerr/media/:mediaType/:tmdbId/file`, `GET /api/letterboxd/:username/rss`. Webhook: `POST /api/seerr/webhook` (shared-secret verified, no Firebase auth).
- Deploy order for a change that touches both: API first (restart the service), then hosting (`npm run deploy`).

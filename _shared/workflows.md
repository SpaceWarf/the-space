# Workflows - commands, environment, deployment

## Commands (run from the workspace root)

| Task | Command |
|---|---|
| Dev server (auto-opens browser) | `npm run dev` |
| Lint | `npm run lint` |
| Frontend tests (Vitest) | `npm test` |
| Functions tests (Node `--test`) | `npm --prefix functions test` |
| Type-check + production build | `npm run build` |
| Deploy hosting | `npm run deploy` (builds, then `firebase deploy --only hosting`) |
| Deploy functions | `firebase deploy --only functions` |
| Check every link and input path | `python -I _tools/links.py` |
| Rebuild the task index | `python -I _tools/index.py _tasks` |

## Environment

`.env` (never committed) holds: `VITE_ENV_FIREBASE_*`, `VITE_TMDB_ACCESS_TOKEN`, `VITE_ENV_JELLYFIN_WEB_URL`. The full list and setup steps live in `README.md`.

The Seerr API key is **not** in `.env` — it is a Firebase secret (`SEERR_API_KEY`) bound to the functions at deploy time.

## Deployment

- Firebase project: `the-space-movie-app` (`.firebaserc`).
- Functions are plain JS, v2 SDK, secret-bound. Key callables (auth required): `getMediaDataV2`, `requestMedia`, `deleteSeerrMedia`, `getLetterboxdRss`. Webhook: `seerrAvailabilityWebhook` (Seerr availability events).
- Deploy order for a change that touches both: functions first, then hosting (`npm run deploy`).

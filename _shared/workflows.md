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

## Environment

All configuration lives in one gitignored root `.env` (shape in `.env.example`). Vite/vitest pick up the `VITE_*` values automatically; the API loads the same file via Node's built-in `--env-file` flag in its npm scripts. On a server, copy the `.env` to the host — no Firebase CLI, no Secret Manager dependency at runtime. See `api/README.md` for the variable table.

## Deployment

- Firebase project: `the-space-movie-app` (`.firebaserc`).
- The self-hosted API (`api/`) replaces the old Cloud Functions. Key routes (auth required): `GET /api/seerr/media`, `POST /api/seerr/media/:mediaType/:tmdbId/requests`, `DELETE /api/seerr/media/:mediaType/:tmdbId/file`, `GET /api/letterboxd/:username/rss`. Webhook: `POST /api/seerr/webhook` (shared-secret verified, no Firebase auth).
- Deploy order for a change that touches both: API first (restart the service), then hosting (`npm run deploy`).

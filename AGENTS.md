# The Space — Agent Guide

## Project Purpose

A personal media library management app for tracking movies and TV series. Users organize items into collections and rankings, track watch status, request downloads via Seerr, and stream via Jellyfin.

## Tech Stack

- **Frontend**: React 19, TypeScript (strict), Vite 7
- **Styling**: SASS/SCSS
- **Routing**: React Router v7
- **Backend**: Firebase (Auth, Firestore, Hosting, v2 Cloud Functions)
- **Media**: Seerr (download requests, media catalog) + Jellyfin (playback)
- **External APIs**: TMDB, Letterboxd RSS
- **Dev tooling**: ESLint (typescript-eslint + react-hooks), Vitest (frontend), Node `--test` (functions)

## Project Structure

```
src/
  components/    # Shared reusable components
  config/        # Firebase config
  contexts/      # React contexts (Auth, Data)
  features/      # Feature modules (home, library, lists, rankings, login, profile, signup, discover)
  pages/         # Page-level components
  services/      # API integrations (Firestore, TMDB, Seerr, Jellyfin, Letterboxd, functions)
  state/         # TypeScript type definitions
  styles/        # Global styles and theme
  utils/         # Utility functions
functions/
  index.js       # Firebase v2 callable functions (getMediaDataV2, requestMedia, deleteSeerrMedia, seerrAvailabilityWebhook, getLetterboxdRss)
  seerr.js       # Seerr API client + playback ID validation
  mediaRequests.js # Shared request/deletion logic with concurrency handling
```

## Architecture Rules

- **Feature isolation**: `features/` modules must not import from other features. Pages may import from any feature.
- **Shared components** live in `src/components/` and can be used anywhere.
- **Type safety**: Strict TypeScript — no `any` types or non-null assertions.
- **Functions use v2 SDK**: `firebase-functions/v2/https` with `onCall` / `onRequest`.

## Build & Test

```bash
npm install                    # Install dependencies
npm run dev                    # Start Vite dev server (auto-opens browser)
npm run build                  # TypeScript check + production build
npm run lint                   # ESLint
npm test                       # Vitest (frontend tests)
npm --prefix functions test    # Node --test (functions tests)
```

## Cloud Functions

Functions are plain JS with secret-bound variables via Firebase Secret Manager:

```bash
cd functions && npm install
firebase deploy --only functions
npm run deploy                 # Deploy hosting only
```

Key callable functions (auth required): `getMediaDataV2`, `requestMedia`, `deleteSeerrMedia`, `getLetterboxdRss`.
Key webhook: `seerrAvailabilityWebhook` — triggered by Seerr availability events.

## Environment

Required `.env` variables (see `README.md` for full list):

- `VITE_ENV_FIREBASE_*` — Firebase config
- `VITE_TMDB_ACCESS_TOKEN` — TMDB API token
- `VITE_ENV_JELLYFIN_WEB_URL` — Public Jellyfin Web entry point

Seerr API key is managed as a Firebase secret (`SEERR_API_KEY`), not in `.env`.

## Firestore Collections

Key collections: `users`, `items`, `collections`, `rankings`, `friends`, `share_requests`, `notifications`, `import_requests`. Document structure is defined in `src/state/`.

## Deployment

```bash
firebase deploy --only functions   # Deploy functions
npm run deploy                      # Build + deploy hosting
```

The Firebase project is `the-space-movie-app` (see `.firebaserc`).

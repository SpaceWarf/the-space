# Architecture - rules stable across every task

## Tech stack

- **Frontend**: React 19, TypeScript (strict), Vite 7
- **Styling**: SASS/SCSS
- **Routing**: React Router v7
- **Backend**: Firebase (Auth, Firestore, Hosting) + self-hosted Fastify API (`api/`)
- **Media**: Seerr (download requests, media catalog) + Jellyfin (playback)
- **External APIs**: TMDB, Letterboxd RSS
- **Tooling**: ESLint (typescript-eslint + react-hooks), Vitest (frontend), Node `--test` (API)

## Rules

1. **Feature isolation**: `src/features/*` modules must not import from other features. `src/pages/*` may import from any feature.
2. **Shared components** live in `src/components/` and may be used anywhere.
3. **Strict TypeScript**: no `any` types, no non-null assertions.
4. **The API is self-hosted**: Fastify in `api/` (TypeScript, strict), replacing the old Cloud Functions. Routes are grouped per backend service (`/api/seerr/*`, `/api/letterboxd/*`); auth is a Firebase ID-token `preHandler` hook; errors use the `{ error: { code, message } }` envelope mirroring HttpsError codes.
5. **One home per fact**: document types in `src/state/`, API clients in `src/services/`, shared UI in `src/components/`, route paths in `src/constants/routes.ts`.
6. **Firestore rules stay as deployed** (`firestore.rules`: open read, auth-gated write) — an accepted decision for a trusted-circle app; access control is client-side. Tasks must not tighten, loosen, or rely on the rules for security without an explicit user decision.

## Source map

| Folder | Job |
|---|---|
| `src/components/` | Shared reusable UI, one folder per component (`Component.tsx` + `component.scss` + `index.ts`) |
| `src/features/` | Feature modules: discover, home, library, lists, login, profile, rankings, signup |
| `src/pages/` | Route-level components; the only layer that may cross feature boundaries |
| `src/services/` | API integrations: firestore, tmdb, seerr, jellyfin, letterboxd, functions, apiClient |
| `src/state/` | TypeScript type definitions; collection shapes (see [data-model.md](data-model.md)) |
| `src/hooks/`, `src/constants/`, `src/contexts/`, `src/utils/`, `src/styles/` | Cross-cutting code |
| `api/` | Self-hosted Fastify API (TypeScript) + its Node `--test` tests |
| `tests/` | Vitest frontend tests |

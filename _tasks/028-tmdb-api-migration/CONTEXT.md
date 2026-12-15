---
title: TMDB migration to the API
description: Move all TMDB calls behind the self-hosted Fastify API so the access token leaves the browser bundle
status: backlog
---

# 028_tmdb-api-migration - TMDB calls move server-side

One job: route every TMDB request through new `/tmdb/*` API routes so `VITE_ENV_TMDB_ACCESS_TOKEN` is no longer inlined into the public bundle, while keeping the browser-facing service signatures unchanged.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task):
  - `api/src/tmdb.ts` (new) — TMDB client: token from `TMDB_ACCESS_TOKEN` env, bounded timeout, upstream error mapping to the `{ error: { code, message } }` envelope
  - `api/src/index.ts` — register `/tmdb/*` routes behind the auth hook (discover, search/multi, find, person, genres, movie/tv details, credits), with per-route Fastify JSON schema validation of query params (strict: reject unknown keys, bound page/limits)
  - `api/test/tmdb.test.ts` (new) — Fastify `inject` tests with a mocked axios layer (mirror `api/test/routes.test.ts` patterns)
  - `src/services/tmdb.ts` — rewrite transport to `apiFetch` from `./apiClient`; exported function signatures unchanged; drop `axios` and `VITE_ENV_TMDB_ACCESS_TOKEN` usage
  - `.env.example`, `README.md`, `api/README.md` — document `TMDB_ACCESS_TOKEN` (API-side) and the removed frontend var
  - `vite.config.ts` — no change expected (dev proxy already covers `/tmdb/*`? verify: proxy is keyed on `/api`; TMDB paths will be `/tmdb/*` — decide and document whether the dev proxy needs a `/tmdb` entry or whether `VITE_API_URL` covers dev too)

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. **API client + routes**: create `api/src/tmdb.ts` and register routes grouped per backend service (`/tmdb/discover/movie`, `/tmdb/discover/tv`, `/tmdb/search/multi`, `/tmdb/find/:externalId`, `/tmdb/person/:personId`, `/tmdb/genres/:type`, `/tmdb/movie/:id`, `/tmdb/tv/:id`, `/tmdb/credits/...` — final shape per the existing `src/services/tmdb.ts` call list). All behind the existing auth preHandler hook; errors use the shared envelope.
2. **Token handling**: `TMDB_ACCESS_TOKEN` read lazily from `process.env` (same pattern as `api/src/config.ts`); missing token → 503-style `unavailable` envelope, never a crash. Add the var to `.env.example` and the API README table. Remove `VITE_ENV_TMDB_ACCESS_TOKEN` from the frontend env surface (keep it out of `.env.example`; the real `.env` keeps working either way since unused vars are ignored).
3. **Frontend transport swap**: rewrite `src/services/tmdb.ts` onto `apiFetch`/`apiFetchText` with identical exported signatures and response types (`src/state/tmdb.ts` untouched). No component changes.
4. **Dev routing decision**: document (and implement if needed) how dev reaches the API — either extend the Vite proxy with a `/tmdb` entry or require `VITE_API_URL` in dev. Pick one, note it in the task's check.md.
5. **Tests**: API tests for the new routes (mock axios; cover 404 passthrough, upstream 5xx → envelope, query validation rejecting unknown params). Frontend: update any tmdb-service mocks in `tests/` that assert axios calls.
6. **Commands**: `npm run lint`, `npm test`, `npm --prefix api test`, `npm --prefix api run typecheck`, `npm run build` — all from the workspace root.
7. Hard limits: no `any`, strict TypeScript on both sides, feature isolation — see architecture.md, do not restate here.

## Outputs

- App changes land in `src/`, `api/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test && npm --prefix api test` pass, `npm run build` succeeds, and a grep of `dist/assets/*.js` for the TMDB token value returns nothing (token provably out of the bundle). A person then confirms in `npm run dev` that Discover search, the add-item modal metadata, and poster/rating rendering all still work. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
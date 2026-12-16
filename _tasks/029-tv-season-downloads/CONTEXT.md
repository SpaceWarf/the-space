---
title: TV Season Downloads
description: Per-season download indicators, play buttons, and season-scoped deletion driven by Sonarr episode files
status: done
---

# 029_tv-season-downloads - seasons, not whole shows

One job: make TV season cards show real per-season download state (from Sonarr episode files) and let deletes remove exactly one season's files (unmonitor first, then delete).

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md`
- Working (this task): `api/src/sonarr.ts`, `api/src/index.ts`, `api/src/media-requests.ts`, `api/src/config.ts`, `src/contexts/DataProvider.tsx`, `src/contexts/DataContext.ts`, `src/components/poster/Poster.tsx`, `src/hooks/useDeleteItem.ts`, `src/components/delete-confirm-modal/DeleteConfirmModal.tsx`, `src/services/seerr.ts`, `src/state/seerr.ts`, `api/test/`, `tests/`

Do NOT load: other tasks' folders, `_archive/`.

## Process

1. **API — Sonarr availability (1 request).** `GET /api/v3/series` already returns per-season `statistics.episodeFileCount > 0`. Build `fetchSonarrSeasonAvailability()` in `api/src/sonarr.ts`: fetch `/series`, map each series' top-level `tmdbId` → sorted list of season numbers whose `statistics.episodeFileCount > 0`. New route `GET /sonarr/availability` (auth via existing preHandler) returning `{ sonarr: { items: [{ tmdbId, seasons }], error } }` — same envelope shape as `/seerr/media` so the frontend degrades identically when Sonarr is down. Add a `fetchSonarrAvailability` seam to `ApiDeps`/`clients`.
2. **API — season-scoped delete.** In `media-requests.deleteMedia`, wire the existing-but-dead `DeleteMediaInput.seasons`: when `seasons` is non-empty and media is tv, do a Sonarr season delete instead of Seerr's all-files `deleteMediaFiles` (Seerr deletes every file for a show — never call it here). Order matters: `PUT /episode/monitor` `{ episodeIds, monitored: false }` FIRST (verified live on their Sonarr v4; bulk endpoint, empty-ids is a safe 202 no-op), then delete that season's episode files via `/episode/file/{id}`. Episode ids come from `GET /episode?seriesId={id}` filtered by `seasonNumber`. Keep existing Firestore checks (ownership, delete locks, intent cancel, library removal) unchanged. Series lookup by top-level `tmdbId` (verified: all 81 live series carry it).
3. **API — per-season request bypass.** `requestMedia` early-returns "available" for Seerr statuses available/partial before submitting; for TV with an explicit `seasons` array, bypass that early return so the request actually reaches Seerr with those seasons (Seerr is the arbiter of duplicates). `parseSeasons` body parsing and `seerr.submitRequest`'s `seasons` payload already exist.
4. **Frontend — data flow.** `DataProvider.fetchMedia` also fetches `/sonarr/availability`; store as `Record<number, number[]>` (tmdbId → seasons) in `DataContext` (new prop `sonarrSeasons`, reset on logout). Poster never imports other features; everything flows through context.
5. **Frontend — Poster per season.** For TV items with `seasonNumber` defined: availability indicator + play button use Sonarr seasons (green/play only when that season has files); download button requests `{ seasons: [seasonNumber] }` via `SeerrService.requestMedia`. Fall back to existing Seerr-based status when Sonarr data is absent/errored. Show-level TV items (no `seasonNumber`) keep current behavior.
6. **Frontend — delete.** `SeerrService.deleteMedia` gains optional `seasons` → query param; DELETE route parses it; `useDeleteItem` passes `[item.seasonNumber]` for TV season items; `DeleteConfirmModal` shows season-scoped warning ("only episodes from Season N") when deleting a TV season item. Update `tests/seerrDeletion.test.tsx` accordingly.
7. Checks: `npm run lint`, `npm test`, `npm --prefix api test` from workspace root. Then `python -I _tools/links.py` and `python -I _tools/index.py _tasks`. Update `api/README.md` route table.

Hard limits: no `any`, feature isolation (`src/features/*` must not import other features), strict TS. Live Sonarr creds exist in `.env` — read-only verification was done; do not run destructive ops against the live instance.

## Outputs

- App changes land in `src/`, `api/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test && npm --prefix api test` all pass. Manual flow verification (real Sonarr delete/unmonitor against live data) is left for the user — do not perform destructive ops overnight.
---
title: Season-level download and delete
description: Enable users to download and delete individual TV seasons instead of all seasons at once
status: backlog
---

# 027_season-download-delete - Per-season download and deletion

One job: When a user clicks the download icon on a TV show, let them pick which seasons to download and send only those to the API. When deleting downloaded files for a TV show, let them pick which seasons to delete and remove only those from Sonarr.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (only if the task touches Firestore shapes)
- Working (this task): 
  - `src/components/poster/Poster.tsx` — season-aware download button
  - `src/components/delete-confirm-modal/DeleteConfirmModal.tsx` — season selection for TV deletion
  - `src/components/add-item-modal/SeasonSelection.tsx` — reusable season picker (already exists)
  - `src/hooks/useDeleteItem.ts` — season-scoped deletion state and handlers
  - `src/services/seerr.ts` — pass season arrays to the API
  - `src/state/seerr.ts` — type definitions for season-scoped requests
  - `api/src/index.ts` — add season parameters to request/delete endpoints
  - `api/src/media-requests.ts` — season-scoped Seerr request logic
  - `api/src/sonarr.ts` — season-scoped Sonarr deletion (created in task 026)
  - `api/test/` — season-scoped API tests

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. **Season-aware type definitions**: Update `src/state/seerr.ts` to add `seasons?: number[]` to the request payload types. The Seerr API accepts a `seasons` array in POST `/api/v1/request` bodies.

2. **API request endpoint**: Update `api/src/index.ts` POST `/api/seerr/media/:mediaType/:tmdbId/requests` to accept an optional `seasons` array in the request body. Update `api/src/media-requests.ts` to pass the `seasons` array to Seerr's POST `/api/v1/request` endpoint when requesting TV media (instead of always sending `"all"`).

3. **API delete endpoint**: Update `api/src/index.ts` DELETE `/api/seerr/media/:mediaType/:tmdbId/file` to accept an optional `seasons` query parameter or request body. Update `api/src/media-requests.ts` to:
   - When `seasons` array is present and media type is TV, call the Sonarr client to delete each season's files
   - Fall back to Seerr's whole-series deletion when no seasons array is provided or when the item is a movie

4. **Frontend service layer**: Update `src/services/seerr.ts` to pass `seasons` arrays in request payloads.

5. **Frontend delete hook**: Update `src/hooks/useDeleteItem.ts` to:
   - Add season selection state for TV shows
   - Pass selected seasons to the API when deleting files or both
   - Update the UI to show season selection when the item is a TV show

6. **Delete modal UI**: Update `src/components/delete-confirm-modal/DeleteConfirmModal.tsx` to:
   - Show a season selection picker (reuse the pattern from `SeasonSelection.tsx`) when the item is a TV show and file deletion is available
   - Pass selected seasons through the delete handlers
   - Update the warning message to explain that season selection deletes only those seasons

7. **Poster download UI**: Update `src/components/poster/Poster.tsx` to:
   - Check if the item has a `seasonNumber` property (TV shows added via AddItemModal will have this)
   - If the item has a seasonNumber, request only that season
   - If the item is show-level (no seasonNumber), show a season selection modal before calling the API

8. **Tests**: Update `api/test/` to cover season-scoped request and deletion flows. Update any frontend tests.

9. **Commands**: Run `npm run lint`, `npm test`, and `npm --prefix api test` from the workspace root.

10. Hard limits: no `any` types, feature isolation — see architecture.md, do not restate here.

## Outputs

- App changes land in `src/`, `api/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

A person clicks the download button on a season-specific TV show poster in `npm run dev` and confirms that only that season appears as requested in the Seerr dashboard. The person then clicks the download button on a show-level TV item, selects specific seasons from a picker, and confirms that only those seasons are requested. The person then deletes a single season via the delete modal, selects which seasons to delete, and confirms that only those seasons are removed from Sonarr (verified by checking the Sonarr UI). First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
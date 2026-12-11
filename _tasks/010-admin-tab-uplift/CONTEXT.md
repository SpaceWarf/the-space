---
title: Admin tab uplift + orphan-cleanup deprecation
description: Retire the Orphaned downloads section end-to-end (component, styles, test, service purpose, Cloud Function branch, docs) and uplift the remaining Admin tab — balanced layout, shared media row, race-guarded search, parallel detail loading, consistent error/loading semantics.
status: done
---

# 010_admin-tab-uplift - the admin tab earns its keep

One job: make the profile Admin tab a balanced, consistent surface for the three tools that remain — and remove the Orphaned downloads feature everywhere it lives, because it is no longer useful.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task):
  - DELETE `src/features/profile/components/AdminOrphanedDownloadsSection.tsx`
  - DELETE `src/features/profile/styles/admin-orphaned-downloads-section.scss`
  - DELETE `tests/seerrOrphans.test.tsx`
  - `src/features/profile/components/ProfileForm.tsx` — drop the orphan import/usage, rebalance the admin columns
  - `src/features/profile/components/ManageItemLockSection.tsx` — search race guards, debounce constant, keyboard nav, shared row
  - `src/features/profile/components/AdminLockedItemsSection.tsx` — parallel detail loading, shared row
  - `src/features/profile/components/AdminAnnouncementSection.tsx` — consistency pass only (error glyph, aria-live, danger semantics on Clear)
  - `src/features/profile/styles/admin-announcement-section.scss`, `admin-locked-items-section.scss`, `manage-item-lock-section.scss` — remove duplicated row rules as they move into the shared component
  - `src/state/seerr.ts` — drop `"orphan"` from the `DeleteMediaRequest` purpose union
  - `functions/mediaRequests.js` — remove the `"orphan"` purpose from validation (the admin-role check and the other-library exclusion special case go with it)
  - `functions/mediaRequests.test.js` — remove/replace the orphan purpose-rejection assertion
  - `README.md` — remove the orphan-cleanup paragraph under "Cleanup and status semantics"
  - NEW shared media row: `src/components/media-row/` (component + scss + index.ts) — but first check whether `src/components/media-tile/MediaTile.tsx` already covers the poster + title + type/year anatomy; reuse it if it fits, extract `media-row` only if it does not
  - Read-only references: `src/constants/ui.ts` (`UI_CONSTANTS.SEARCH_DEBOUNCE_DELAY`), `src/utils/errorHandler.ts`

Do NOT load: other tasks' folders (009 is backlog — do not assume its `user-row` component exists), `_archive/`, the whole `_shared/` folder. Do NOT touch `src/components/header/`, `src/components/notifications/`, Firestore rules, or any stored data shape — this task changes no Firestore shape; the `"orphan"` purpose removal is input validation only. No Firestore shape changes.

## Process

1. **Retire orphan cleanup, end to end**: delete the component, its scss, and `tests/seerrOrphans.test.tsx`; remove the import and usage from `ProfileForm.tsx`; drop `"orphan"` from `DeleteMediaRequest` in `src/state/seerr.ts`; in `functions/mediaRequests.js` remove `"orphan"` from the accepted purposes, the admin-role check that only orphan used, and the `input.purpose === "orphan"` branch of the other-library exclusion; update `functions/mediaRequests.test.js` so the orphan rejection test is gone and the library/collection paths still pass; remove the orphan-cleanup paragraph from `README.md`. Deployed functions will reject `purpose: "orphan"` after the next deploy — that is the intended deprecation.
2. **Rebalance the Admin tab layout**: with the orphan card gone, `profile-form__admin-content`'s right column is empty. Regroup by affinity in `ProfileForm.tsx`: the two item-centric tools (Manage Item Lock, Admin Locked Items) in one column, Manage Announcement in the other — or switch to the integrations tab's `auto-fill` grid if that reads better in `npm run dev`. Pick one and make both breakpoints (lg stack, wide two-column) intentional.
3. **Shared media row**: `ManageItemLockSection` search results and `AdminLockedItemsSection` list rows render the same anatomy (poster thumbnail with placeholder fallback, title, type • year, trailing action). Check `MediaTile` first; otherwise extract `src/components/media-row/` following the `src/components/empty-state/` convention. Render both lists through it and delete the duplicated poster/row rules from the two scss files.
4. **Harden `ManageItemLockSection` search** (same pattern as the 006 AddItemModal work): guard the debounced search effect so a slow earlier query can never overwrite a newer one (request-id ref or AbortController — pick one); replace the hardcoded `300` debounce with `UI_CONSTANTS.SEARCH_DEBOUNCE_DELAY`; add ArrowUp/ArrowDown + Enter navigation over results while keeping them tabbable; keep the TMDB-ID direct path behavior unchanged.
5. **Parallelize `AdminLockedItemsSection` loading**: the detail loop awaits TMDB per lock sequentially (and re-runs the whole fetch on every `items` change). Fetch details in parallel batches (chunk of 5, like the retired orphan section did), and skip re-fetching details for tmdbIds already resolved — only look up library items freshly.
6. **Consistency pass across the three remaining sections**: the text "⚠" error glyph becomes the FontAwesome icon used elsewhere; error/success banners get `aria-live="polite"`; loading states use the shared `Skeleton` component instead of per-section spinner cards where a list is about to render; Clear Announcement (destructive) gets the same danger-hover treatment 009 gives Remove/Deny — define it once, reuse.
7. Hard limits: no `any`, no non-null assertions, strict TypeScript, feature isolation — the shared row lives in `src/components/` and is imported by `src/features/profile/` only. No Firestore shape changes.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` and `npm --prefix functions test` pass, and a person signed in as admin clicks through the Admin tab in `npm run dev` and confirms: Orphaned downloads is gone with no empty column left behind; the two item tools sit together; lock search survives fast typing without stale results and supports arrow keys; the locked-items list loads without a sequential stall; Clear Announcement reads as destructive; error banners share one icon. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.

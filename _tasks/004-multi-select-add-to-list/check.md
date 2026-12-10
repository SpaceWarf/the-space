pass: npm run lint && npm test && npm run build all succeed

## Verification

- `npm run lint` — 0 errors (3 pre-existing warnings in unrelated files)
- `npm test` — 41/41 tests pass
- `npm run build` — production build succeeds

## Final behavior

The modal uses a "checked = desired final membership" model:

- A list's checkbox defaults to its **actual membership** (user overrides only once toggled), so already-in lists always render pre-checked — even if lists finish loading after the modal opened.
- Save computes the diff: checked + not in list → add; unchecked + in list → remove; unchanged → no-op. The Save button is disabled when there is nothing to save.
- Already-in rows are **enabled checkboxes** (the original bug — they rendered disabled because no page provided `onRemoveFromList` — is fixed by wiring the callback end-to-end).
- A de-selected already-in row shows "Will be removed on save".
- Search filtering no longer clears the selection.

## Wiring (end-to-end removal path)

- `src/state/list.ts`: new shared `listItemMatchesItem` helper (tmdbId; + seasonNumber for TV) — replaces inline duplicate matching in the modal and list-detail.
- `AddToListModal`: multi-select via a `membershipOverrides` map (checkbox defaults to actual membership), diff-based `handleSave`, optional `onRemoveFromList` prop.
- `Poster` → `LibrarySections` / `HomeSections` → `library.tsx`, `home.tsx`, `list-detail.tsx`: `onRemoveFromList` prop threading; each page implements `handleRemoveFromList` (fetch freshest list, filter matching entry, update, sync rankings removal, refresh).
- SCSS: radio → checkbox selector; `--disabled` modifier replaced by `--deselected`.

See `IMPLEMENTATION_SUMMARY.md` for the full file-by-file breakdown.

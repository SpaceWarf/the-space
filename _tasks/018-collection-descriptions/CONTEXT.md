---
title: Collection descriptions
description: Add an optional one-line description to collections, from data model through UI
status: active
---

# 018_collection-descriptions - say what a collection is for

One job: give collections an optional description so shared and numerous collections are legible at a glance.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (this task touches the Firestore shape — update it)
- Working (this task): `src/state/list.ts`, `src/services/firestore.ts`, `src/features/lists/components/CreateListModal.tsx`, `src/features/lists/components/ListCard.tsx`, `src/pages/list-detail/components/ListDetailHeader.tsx`, `src/pages/lists/lists.tsx`, `src/features/lists/styles/**`, tests under `tests/`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

Depends on: 015-home-dedup (shared CRUD hooks mean the create/edit flow changes in one place, not three).

## Process

1. Data model: add optional `description?: string` to the `List` type in `src/state/list.ts`; document the shape in `_shared/data-model.md`. No migration needed (optional field); confirm `firestore.rules` does not reject the new field for collection docs.
2. Create/edit: let `CreateListModal` capture an optional description (single-line or short textarea) in both create and edit flows; wire it through `FirestoreService.createList` / `updateList`.
3. Display: show the description on `ListCard` (truncated, with title tooltip) and on the detail page header under the collection name. Empty description renders nothing — no placeholder clutter.
4. Search: include descriptions in the hub search matching introduced by 017 (coordinate the working path if 017 lands first; if not, leave search untouched and note it for 017).
5. Add or update tests under `tests/` for the new field's plumbing. Run `npm test`.
6. Hard limits: no `any`, no non-null assertions, feature isolation — see architecture.md. Descriptions are plain text; no markdown rendering.

## Outputs

- App changes land in `src/`, `tests/`, and `_shared/data-model.md`
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through in `npm run dev`: create a collection with a description, see it on the card and the detail header, edit it, and confirm collections without descriptions render as before. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.

## Notes (implementation record)

- Status: implemented; automated checks green (32 files / 186 tests, lint clean, tsc clean). Awaiting the person click-through in `npm run dev` before check.md is written.
- **Data model**: `description?: string` added to `List` (`src/state/list.ts`); `_shared/data-model.md` gained a `List` shape section (including the `ListItemMetadata` summary and the note that `firestore.rules` does not schema-validate, so no rules change is needed — confirmed: the rules are `allow write: if request.auth != null`, field-agnostic).
- **Capture**: `CreateListModal` gained an optional single-line description field via the shared `NameFormModal`'s existing `renderExtra` slot (caller-owned state, reset via `onOpenReset`). `onCreate` is now `(name, description?)`. All three collection edit/create flows pass it through: the collections hub (`crud.create`/`crud.rename`), the list-detail page, and the home page. Rankings are unaffected (their seed fields are `listId`/`unrankedItems`).
- **Storage**: `useEntityCrud`'s seed type renamed `CreateRankingSeed` → `CreateEntitySeed` (only used inside the hook; not barrel-exported) with `description?: string`. `create` passes the description into `FirestoreService.createList`; `rename(entityId, name, description?)` passes it into `updateList`. Empty descriptions are stored as the empty string (not undefined) so an edit can clear a previously set description — `removeUndefinedValues` only strips `undefined`, so `""` is what survives an update.
- **Display**: `EntityCard` gained an optional `description` prop (truncated one-liner with a hover tooltip, rendered between the title group and the stats row); `ListCard` passes `list.description`. `DetailHero` gained an optional `subtitle` prop rendered under the title; `ListDetailHeader` passes `list.description`. Empty/whitespace descriptions render nothing — no placeholder clutter.
- **Search**: the collections hub search (017's URL-synced search) now also matches `list.description` — 018 coordinated with 017's implementation as the spec anticipated.
- **Tests**: `tests/hubBrowseUx.test.tsx` gained 3 (create-modal description reaches `createList`; empty-description edit stores `""` so it can clear; description renders on the card and is searchable). 10 tests in the file, 186 total.
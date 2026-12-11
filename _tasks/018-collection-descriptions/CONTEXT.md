---
title: Collection descriptions
description: Add an optional one-line description to collections, from data model through UI
status: backlog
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
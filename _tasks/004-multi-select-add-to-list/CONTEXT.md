---
title: Multi-select add to list modal
description: Add to List modal supports multi-select checkboxes to add an item to multiple lists at once and de-select already-selected lists to remove the item from them.
status: done
---

# 004_multi-select-add-to-list - add to multiple lists in one action

One job: refactor the AddToListModal to support multi-select checkboxes (replacing single-select radio buttons) so users can add an item to multiple lists simultaneously and remove it from lists by de-selecting them.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/components/add-to-list-modal/AddToListModal.tsx`, `src/components/add-to-list-modal/add-to-list-modal.scss`, `src/components/poster/Poster.tsx`, `src/pages/library/library.tsx`, `src/pages/home/home.tsx`, `src/pages/list-detail/list-detail.tsx`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. **Modal state change**: Convert `selectedListId: string | null` to `selectedListIds: Set<string>` in `AddToListModal.tsx`. Update the reset logic in the `useEffect` that clears state on close.
2. **Checkbox UI**: Replace `<input type="radio">` with `<input type="checkbox">` for both available and already-in lists. Available lists start unchecked; already-in lists start checked (with the item).
3. **Multi-select toggle handler**: Create `handleToggleList(listId: string)` that adds/removes the listId from the `selectedListIds` set.
4. **Add handler refactor**: Update `handleAdd` to process all selected lists:
   - For each list in `selectedListIds`, check if the item is already in it.
   - If the item is not in the list and the list is selected → add it.
   - If the item is in the list and the list is de-selected → remove it.
   - Call `onAddToList` for each list that needs an add or remove operation.
5. **Remove handler**: The page-level handlers (`handleAddToList` in `library.tsx`, `home.tsx`, `list-detail.tsx`) need to support both add and remove operations. Modify them to accept an `action: "add" | "remove"` parameter or split into `onAddToList` and `onRemoveFromList` callbacks.
6. **Prop type update**: Update the `onAddToList` prop type in `AddToListModal.tsx` and `Poster.tsx` to support the new signature if needed, or add a separate `onRemoveFromList` callback.
7. **Button label**: Change the "Add to Collection" button to show a count when multiple lists are selected (e.g., "Add to 3 collections" or "Update 2 collections").
8. **Search filter**: Update the search filter logic to preserve the selection when filtering (currently it clears selection if the selected list is filtered out; with multi-select, preserve the selection set even if some lists are hidden by search).
9. **SCSS updates**: Update `.add-to-list-modal__list-option` styles to handle checkbox state instead of radio state. The `&--selected` modifier should apply to checked checkboxes, not the selected radio.
10. **Lint and test**: Run `npm run lint` and `npm test` from the workspace root to verify no regressions.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes from the workspace root. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
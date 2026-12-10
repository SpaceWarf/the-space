# Task 004: Multi-Select Add to List Modal - Implementation Summary

## Status: ✅ COMPLETE

All checks passed:
- ✅ `npm run lint` - 0 errors (3 pre-existing warnings unrelated to this task)
- ✅ `npm test` - 41 tests passing
- ✅ `npm run build` - successful production build

## What Changed

### Core Feature: Multi-Select Add + Remove
The AddToListModal now uses a "checked = desired final membership" model. When it opens, every list the item is already in is **pre-checked**; saving applies the diff between the checked state and actual membership:

- Checked + not in list → item is **added** to that list
- Unchecked + in list → item is **removed** from that list
- Unchanged lists → no-op

Users can check several lists at once to add an item to all of them, and uncheck already-in lists to remove it from them — in one action.

### Technical Implementation

#### 1. Shared membership matcher (`src/state/list.ts`)
- **Added** `listItemMatchesItem(listItem, item)`: single source of truth for item identity (tmdbId; plus seasonNumber for TV, where undefined means whole show). Replaces inline duplicate matching logic in the modal and list-detail's `removeItemFromCollection`.

#### 2. Modal state & logic (AddToListModal.tsx)
- **Changed**: `selectedListId: string | null` → `membershipOverrides: Map<string, boolean>`
- **Desired-membership model**: a list's checkbox is checked when the user has overridden it, otherwise it defaults to the list's *actual* membership (`isListChecked`). Already-in lists therefore always render pre-checked — even if the lists finish loading after the modal opened (no seeding effect / stale-set race)
- **Save is diff-based** (`handleSave`): computes `listsToAdd` / `listsToRemove` from desired-vs-actual membership; removals only computed when `onRemoveFromList` is provided
- **Already-in rows** are enabled checkboxes when `onRemoveFromList` is provided (previously hard-disabled); a de-selected row shows "Will be removed on save"
- **Button**: single "Save Changes" label, disabled when there are no pending changes (or while saving/loading)
- **Search**: selection is preserved across filtering (the effect that cleared selection on filter-out was removed)

#### 3. New prop: `onRemoveFromList` (optional)
- **Signature**: `(listId: string, itemId: string) => Promise<void>`
- Threads through `Poster` → `LibrarySections` / `HomeSections` → pages
- Optional for backward compatibility, but **all three pages that render the modal now provide it**, so removal works everywhere the modal appears

#### 4. Page handlers
Each page gained `handleRemoveFromList(listId, itemId)`:
- `src/pages/library/library.tsx`, `src/pages/home/home.tsx`: resolve the library item by id, fetch the freshest list from Firestore, filter out the matching entry via `listItemMatchesItem`, update, sync rankings removal (`syncCollectionToRankings(listId, undefined, removed)`), refresh lists
- `src/pages/list-detail/list-detail.tsx`: same pattern; additionally its existing `removeItemFromCollection` was refactored to use the shared matcher (dedupe)

Note: on the list-detail page the current collection also appears pre-checked in the modal; unchecking it removes the item from the viewed collection (server files are untouched — same semantics as the existing "remove from collection" flow). The dedicated delete button (with Seerr file-deletion options) is unchanged.

#### 5. SCSS (add-to-list-modal.scss)
- `input[type="radio"]` → `input[type="checkbox"]` selector
- Removed the now-unused `&--disabled` modifier; added `&--deselected` (dims rows marked for removal)

### Files Modified
1. `src/state/list.ts` - added `listItemMatchesItem`
2. `src/components/add-to-list-modal/AddToListModal.tsx` - multi-select, desired-membership model, diff-based save
3. `src/components/add-to-list-modal/add-to-list-modal.scss` - checkbox styles, `--deselected`
4. `src/components/poster/Poster.tsx` - `onRemoveFromList` pass-through
5. `src/features/library/components/LibrarySections.tsx` - `onRemoveFromList` pass-through
6. `src/features/home/components/HomeSections.tsx` - `onRemoveFromList` pass-through
7. `src/pages/library/library.tsx` - `handleRemoveFromList` + wiring
8. `src/pages/home/home.tsx` - `handleRemoveFromList` + wiring
9. `src/pages/list-detail/list-detail.tsx` - `handleRemoveFromList` + wiring + matcher dedupe

## User Experience
- **Multi-add**: check several lists at once; the item lands in all of them
- **Multi-remove**: uncheck already-in lists; the item is removed from all of them on save
- **Clear state on open**: already-in lists are always pre-checked, so the modal always reflects reality
- **Search-friendly**: selection persists even when search filters hide some lists

## Architecture Compliance
- ✅ Feature isolation maintained (modal in shared components, pages import from features)
- ✅ No `any` types, no non-null assertions
- ✅ Strict TypeScript throughout
- ✅ All 41 tests pass; production build succeeds

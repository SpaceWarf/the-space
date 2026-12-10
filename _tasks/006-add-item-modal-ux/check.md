pass

## Implementation Summary

All task requirements have been successfully implemented:

### 1. Stale-Response Guards ✓
- Added `searchRequestIdRef` and `selectionRequestIdRef` to guard against stale async responses
- Replaced hardcoded 500ms debounce with `UI_CONSTANTS.SEARCH_DEBOUNCE_DELAY`
- All async operations (search, item selection, load more) now check request IDs before updating state

### 2. Trending Empty State ✓
- Added `TmdbService.getTrending()` method fetching `/trending/all/week`
- Trending items load when modal opens and search is empty
- Filter chips apply to trending items as well as search results
- Poster placeholders render for items without poster paths

### 3. Search Results Context ✓
- **In-library badges**: Results that match existing library items show a green "In library" badge
- **Media-type filter chips**: All / Movies / TV Series filter buttons above results
- **Keyboard navigation**: ArrowUp/ArrowDown move focus through results, Enter selects
- **Load more**: Pagination button appends additional pages, dedupes by media_type+id
- **Poster fallback**: Placeholder tiles with film/TV icons render when poster_path is null

### 4. View-Transition Polish ✓
- Modal title updates to reflect selected item: "Add {title} to Library"
- Focus management: search input focuses on back, add button ref available for detail view
- CSS animation `add-item-view-in` with `prefers-reduced-motion` support

### 5. Metadata Layout Rework ✓
- **Hero section**: Rating bar visualization, genre pills, top-billed cast row (8 members)
- **Cast photos**: Circular avatars with fallback placeholders
- **Collapsible "More details"**: Production countries, financials, external IDs, homepage behind `<details>` toggle
- **Primary grid**: Basic info, ratings, duration, production companies, TV-specific fields

### 6. Additional UX Improvements (from scope additions)
- **Media-type filter chips**: Client-side filtering of search results and trending
- **Poster fallback**: Icon-based placeholders for missing posters
- **Inline retry**: "Try again" button on error banner re-runs the last search query

### Testing ✓
- All 5 new tests pass: trending load, in-library badges, filter chips, poster placeholder, load more deduplication
- Full test suite passes (49 tests)
- Build succeeds with no TypeScript errors
- Lint passes with only pre-existing warnings

### Files Modified
- `src/features/library/components/AddItemModal/AddItemModal.tsx` - Main component with race guards, trending, focus management
- `src/features/library/components/AddItemModal/SearchSection.tsx` - Filter chips, keyboard nav, badges, load more, poster fallback
- `src/features/library/components/AddItemModal/MetadataDisplay.tsx` - Hero section, cast row, collapsible details
- `src/features/library/components/AddItemModal/ModalActions.tsx` - Added addButtonRef prop
- `src/features/library/styles/add-item-modal.scss` - All new styles, cleaned up dead code
- `src/services/tmdb.ts` - Added getTrending() method
- `tests/addItemModal.test.tsx` - New comprehensive test suite

### Task Status
**DONE** - All requirements implemented, tested, and building successfully.
## Follow-up adjustments (2026-12-10, user feedback)

1. **Hover cutoff fixed** — MediaTile's hover lift (`translateY(-4px)`) was clipped by the scroll containers; added `padding-top: $spacing-sm` to `.add-item-modal__results` and `.add-item-modal__trending-grid`.
2. **Rating bar removed** — hero rating reverted to the simple value + star pattern used in the primary grid; `__rating-visual`/`__rating-bar`/`__rating-bar-fill` SCSS deleted.
3. **Modal widened** — Add Item modal `max-width` raised 800px → 960px (split the shared rule in `base-modal.scss`; list/ranking modals stay at 800px, out of task scope).
4. **Search results/trending now render as MediaTile cards** matching the library grid UI; keyboard nav retargeted to `.media-tile`; empty-state condition bug fixed (`!showEmpty` made it unreachable); empty state gained an icon + hint and a test.

Checks after adjustments: `npm run lint` (0 errors), `npm test` (50 passed), `npm run build` (clean).

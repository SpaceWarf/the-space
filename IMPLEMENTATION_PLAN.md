# Implementation Plan — 10 Priority Improvements

> Status: In Progress | Created: 2026-11-27 | Last Updated: 2026-11-28

---

## Overview

This document breaks down the selected improvements from the codebase analysis into concrete, ordered work items. Each item includes: scope, files to create/modify, and implementation notes.

**Selected improvements:**

| # | Item | Status |
|---|------|--------|
| 1.2 | FirestoreService modularization | ✅ Completed (2026-11-28) |
| 1.3 | Shared delete logic extraction | ✅ Completed (2026-11-28) |
| 2.1 | Firestore offline persistence | 📋 Pending |
| 2.2 | Shared entities listener batching | 📋 Pending |
| 2.3 | Virtualized lists | 📋 Pending |
| 4.5 | Collection templates | 📋 Pending |
| 5.1 | Skeleton loaders | ✅ Completed (2026-11-28) |
| 5.3 | Rich empty states | ✅ Completed (2026-11-28) |
| 5.5 | Poster image loading UX | ✅ Completed (2026-11-28) |

**Removed:** 5.2 Enhanced toasts (deferred — not needed)

---

---

## 1.2 — FirestoreService Modularization ✅ Completed

**Risk:** 🟡 `FirestoreService` is 1,700+ lines — a god object that's hard to review, test, and maintain.

**Completed:** 2026-11-28 — 3,918-line monolith extracted into 6 focused modules + 532-line delegation wrapper. Zero breaking changes.

> **What changed:**
> - `firestore.ts`: 3,918 → 532 lines (thin delegation layer)
> - `userService.ts`: 875 lines (user CRUD + friend codes)
> - `itemService.ts`: 790 lines (item CRUD + delete locks)
> - `listService.ts`: 860 lines (list CRUD + share management)
> - `rankingService.ts`: 799 lines (ranking CRUD + recipient sync)
> - `notificationService.ts`: 302 lines (notifications + announcements)
> - `importRequestService.ts`: 191 lines (import requests)
> - All 31 existing import sites continue working via `FirestoreService` delegation

### What changes

| File | Action |
|------|--------|
| `src/services/userService.ts` | **Create** — user CRUD, friend codes, role checks |
| `src/services/itemService.ts` | **Create** — item CRUD, delete locks |
| `src/services/listService.ts` | **Create** — list CRUD, share management |
| `src/services/rankingService.ts` | **Create** — ranking CRUD, recipient sync |
| `src/services/notificationService.ts` | **Create** — notification CRUD |
| `src/services/firestore.ts` | **Modify** — thin wrapper re-exporting the new modules for backward compatibility |

### Implementation details

Extract methods from `FirestoreService` into focused modules:

**UserService** (~200 lines):
- `getUser()`, `subscribeToUser()`
- `createUser()`, `setUser()`, `getUsers()`
- `isFriendCodeUnique()`, `generateUniqueFollowCode()`
- `getUsersByField()`

**ItemService** (~400 lines):
- `createItem()`, `updateItem()`, `deleteItem()`
- `getItems()`, `subscribeToItems()`, `getItem()`
- `getDocument()`, `getCollection()`, `setDocument()`, `updateDocument()` (generic helpers — keep here or move to a separate `firestoreBase.ts`)

**DeleteLockService** (~350 lines, can be part of `itemService.ts`):
- `getDeleteLock()`, `incrementDeleteLock()`, `decrementDeleteLock()`
- `updateDeleteLockAdminStatus()`
- `getAdminLockedItems()`, `getAllItemsByTmdbId()`
- `syncDeleteLockCount()`, `resetDeleteLockCount()`
- `getAllLibraryItems()`

**ListService** (~450 lines):
- `createList()`, `updateList()`, `deleteList()`, `getList()`
- `getLists()`, `subscribeToLists()` (with shared-list merging logic)

**RankingService** (~500 lines):
- `createRanking()`, `updateRanking()`, `deleteRanking()`, `getRanking()`
- `getRankings()`, `subscribeToRankings()` (with shared-ranking merging)
- `subscribeToRanking()` (single ranking listener)
- `getRecipientRankings()`, `syncRankingToRecipients()`
- `syncCollectionToRankings()`

**NotificationService** (~150 lines):
- `subscribeToNotifications()`
- `subscribeToFriendRequests()`
- `subscribeToShareRequests()`
- `createNotification()`
- `deleteShareRequestsByListId()`, `getShareRequestsByListId()`

**ImportRequestService** (~100 lines):
- `createImportRequest()`, `subscribeToImportRequests()`
- `deleteImportRequestsByItem()`

**Backward-compat layer** in `firestore.ts`:
```ts
// Keep this file as a barrel re-export for existing imports
export { UserService } from './userService';
export { ItemService, DeleteLockService } from './itemService';
export { ListService } from './listService';
export { RankingService } from './rankingService';
export { NotificationService } from './notificationService';
export { ImportRequestService } from './importRequestService';

// Re-export FirestoreService class for zero breaking changes
export { FirestoreService } from './firestore';
```

The `FirestoreService` class stays in `firestore.ts` but delegates to the new modules internally, so all 31 existing import sites continue to work without modification. This is a non-breaking refactor — teams can migrate usages gradually.

### Verification steps

1. `npm run build` passes with zero type errors
2. All 31 existing import sites still compile
3. Unit tests pass (add tests for new modules)
4. Manual QA on home, library, lists, rankings pages

---

## 1.3 — Shared Delete Logic Extraction ✅ Completed

**Risk:** 🟡 ~200 lines of duplicate delete-flow logic in `home.tsx` and `library.tsx`.

**Completed:** 2026-11-28 — Extracted into `useDeleteItem` hook (~80 lines removed from each page).

> **What changed:**
> - `src/hooks/useDeleteItem.ts`: custom hook encapsulating entire delete decision tree
> - `src/pages/home/home.tsx`: replaced inline delete state/logic with hook
> - `src/pages/library/library.tsx`: same

### What changes

| File | Action |
|------|--------|
| `src/hooks/useDeleteItem.ts` | **Create** — custom hook encapsulating the entire delete decision tree |
| `src/pages/home/home.tsx` | **Modify** — replace inline delete state/logic with hook usage |
| `src/pages/library/library.tsx` | **Modify** — same |

### Implementation details

Extract into a hook that returns the full delete UI contract:

```ts
// src/hooks/useDeleteItem.ts

export interface DeleteItemResult {
  deleteItemId: string | null;
  deleteLockCount: number;
  isAdminLocked: boolean;
  isDeleting: boolean;
  getDeleteItem: () => Item | null;
  getDeleteItemSeerrId: () => number | null;
  getDeleteItemHasFiles: () => boolean;
  getDeleteItemTitle: () => string;
  handleDeleteClick: (itemId: string) => Promise<void>;
  handleDeleteFiles: () => Promise<void>;
  handleDeleteFromLibrary: () => Promise<void>;
  handleDeleteBoth: () => Promise<void>;
  handleClose: () => void;
}
```

The hook encapsulates:
- State: `deleteItemId`, `deleteLockCount`, `isAdminLocked`, `isDeleting`
- Logic: fetching lock count from `FirestoreService.getDeleteLock()`
- Seerr ID resolution (same pattern as current code)
- All three delete actions (`handleDeleteFiles`, `handleDeleteFromLibrary`, `handleDeleteBoth`)
- The `getDeleteItem()` / `getDeleteItemTitle()` / `getDeleteItemHasFiles()` helpers

Each page then becomes:

```tsx
const {
  deleteItemId, deleteLockCount, isAdminLocked, isDeleting,
  getDeleteItem, getDeleteItemTitle, getDeleteItemHasFiles,
  handleDeleteClick, handleDeleteFiles, handleDeleteFromLibrary, handleDeleteBoth, handleClose,
} = useDeleteItem({ items, seerrMedia, seerrError, refreshItems, refreshMedia, toast });
```

And the JSX is reduced to mounting the `DeleteConfirmModal` with the hook's values.

### Verification steps

1. Home page delete flow works identically
2. Library page delete flow works identically
3. No TypeScript errors
4. Delete lock counts still display correctly
5. Seerr deletion paths (files only / library only / both) all work

---

## 2.1 — Firestore Offline Persistence

**Risk:** 🔴 App shows loading spinner indefinitely or errors when offline.

### What changes

| File | Action |
|------|--------|
| `src/config/firebase.ts` | **Modify** — enable Firestore offline persistence |
| `src/contexts/DataProvider.tsx` | **Modify** — handle offline state in loading logic |
| `src/main.scss` | **Modify** — add offline banner styles |
| `src/components/offline-banner/OfflineBanner.tsx` | **Create** |
| `src/main.tsx` | **Modify** — render offline banner |

### Implementation details

**Enable persistence in Firebase config:**
```ts
// src/config/firebase.ts
import { enableIndexedDbPersistence } from "firebase/firestore";

enableIndexedDbPersistence(db)
  .catch((err) => {
    if (err.code == 'failed-precondition') {
      // Multiple tabs open — persistence can only work in one tab at a time
      console.warn('Firestore persistence failed: multiple tabs open');
    } else if (err.code == 'unimplemented') {
      console.warn('Firestore persistence not available in this browser');
    }
  });
```

**Offline detection hook:**
```ts
// src/hooks/useOnlineStatus.ts
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  return isOnline;
}
```

**OfflineBanner component:**
A small dismissable banner at the top of the app:
```
⚠ You're offline — changes will sync when reconnected
```

**DataProvider adjustments:**
- Set `seerrLoaded = true` immediately when offline (Seerr data was loaded on last online session, so use cached version)
- Don't block rendering on Seerr fetch when offline
- Items/lists/rankings listeners continue from Firestore cache

### Verification steps

1. Load app fully online, then disconnect network
2. Confirm pages render from cache (not infinite spinner)
3. Make a change (e.g., toggle item status) while offline
4. Reconnect — confirm change syncs to Firestore

---

## 2.2 — Shared Entities Listener Batching

**Risk:** 🟡 Each shared list/ranking spawns a separate `onSnapshot` listener. With 20 shared lists, that's 20 concurrent listeners.

### What changes

| File | Action |
|------|--------|
| `src/services/firestore.ts` | **Modify** — in `subscribeToLists()` and `subscribeToRankings()`, replace per-entity listeners with a single `whereIn` query |

### Implementation details

**Current approach:**
```ts
// For each shared list ID, spawn onSnapshot(docRef) — one per list
sharedListIds.forEach((listId) => {
  const listDocRef = doc(db, DbTable.LISTS, listId);
  const unsubscribeShared = onSnapshot(listDocRef, ...);
  sharedListUnsubscribes.push(unsubscribeShared);
});
```

**New approach — batch with `whereIn`:**
```ts
// Firestore supports whereIn for up to 10 values; for larger sets, batch in groups of 10
const BATCH_SIZE = 10;
const sharedListIdsArray = Array.from(sharedListIds);

for (let i = 0; i < sharedListIdsArray.length; i += BATCH_SIZE) {
  const batch = sharedListIdsArray.slice(i, i + BATCH_SIZE);
  const listsQuery = query(
    collection(db, DbTable.LISTS),
    whereFieldArray("id", "==", batch), // Note: Firestore whereIn has 10-limit
  );
  // ... single listener per batch
}
```

**Caveat:** Firestore `whereIn` has a 10-value limit. For lists > 10, use multiple `whereIn` queries with one listener each. This still reduces 20 listeners to 2-3.

**Alternative approach — polling fallback:**
If batching is too complex, fall back to a single `onSnapshot` that polls shared list documents every 30 seconds instead of real-time:
```ts
const pollSharedEntities = async (ids: string[], collection: string) => {
  const q = query(collection(db, collection), whereFieldArray("id", "==", ids));
  const snap = await getDocs(q);
  // merge into callback
};
```

### Verification steps

1. Create 15+ shared lists (or use test account)
2. Verify all shared lists appear in UI
3. Verify changes to shared lists still propagate (real-time or within poll interval)
4. Confirm listener count in browser devtools is reduced

---

## 2.3 — Virtualized Lists

**Risk:** 🟡 Library pages with 200+ items render all items in DOM, causing janky scrolling.

### What changes

| File | Action |
|------|--------|
| `package.json` | **Modify** — add `@tanstack/react-virtual` dependency |
| `src/features/library/components/LibrarySections.tsx` | **Modify** — wrap item rendering in virtualizer |
| `src/features/library/styles/library-sections.scss` | **Modify** — add virtualizer styles |

### Implementation details

**Install:**
```bash
npm install @tanstack/react-virtual
```

**Virtualized grid in LibrarySections:**
```tsx
import { useVirtualizer } from '@tanstack/react-virtual';

const virtualizer = useVirtualizer({
  count: sortedItems.length,
  getScrollElement: () => scrollContainerRef.current,
  estimateSize: () => 320, // approximate card height
  overscan: 5,
});
```

Render only visible items:
```tsx
{virtualizer.getVirtualItems().map((virtualRow) => (
  <div
    ref={virtualizer.measureElement}
    data-index={virtualRow.index}
    style={{
      height: virtualRow.size,
      transform: `translateY(${virtualRow.start}px)`,
    }}
  >
    <MediaTile item={sortedItems[virtualRow.index]} />
  </div>
))}
```

**Apply to:**
- Library grid (primary use case)
- Home page "Recently Added" section if > 25 items
- Discover results (already paginated, but virtualize within each page)

**Note:** Keep non-virtualized rendering for grouped views (grouped by status) since groups are typically small (< 50 items each). Virtualize only flat lists.

### Verification steps

1. Add 200+ items to library
2. Scroll through — confirm smooth 60fps
3. Verify status-grouped view still works (not virtualized)
4. Verify responsive grid (column count changes with viewport)

---

## 4.5 — Collection Templates / Presets

**Risk:** 🟡 Creating themed collections requires manual work.

### What changes

| File | Action |
|------|--------|
| `src/state/template.ts` | **Create** — template type definitions |
| `src/services/templateService.ts` | **Create** — template data (client-side, no server storage) |
| `src/features/lists/components/CreateListModal.tsx` | **Modify** — add "from template" option |
| `src/features/lists/styles/create-list-modal.scss` | **Modify** — template picker styles |
| `src/components/template-picker/TemplatePicker.tsx` | **Create** |

### Implementation details

**Template type:**
```ts
export type CollectionTemplate = {
  id: string;
  name: string;
  description: string;
  icon: string; // FontAwesome icon class
  populate: () => Promise<ListItemMetadata[]>;
};
```

**Built-in templates:**
```ts
export const COLLECTION_TEMPLATES: CollectionTemplate[] = [
  {
    id: 'best-of-year',
    name: 'Best of 2026',
    description: 'Top-rated movies from this year',
    icon: 'fas fa-trophy',
    populate: async () => {
      // Fetch TMDB discover: year=2026, sort=rating, limit=20
      const results = await TmdbService.discoverMovies({
        genreIds: [], yearIntervals: ['2020s'],
        ratingFilter: '8', sortBy: 'rating',
        lengthIntervals: [], originalLanguage: null, cast: [],
      });
      return results.results.slice(0, 20).map(r => ({
        tmdbId: r.id, title: r.title, posterPath: r.poster_path,
        mediaType: 'movie', releaseDate: r.release_date,
        genres: [], voteAverage: r.vote_average,
      }));
    },
  },
  {
    id: 'sci-fi-classics',
    name: 'Sci-Fi Classics',
    description: 'Highest-rated science fiction films',
    icon: 'fas fa-rocket',
    populate: async () => { /* fetch genre=872, rating>=7.5 */ },
  },
  {
    id: 'recently-released',
    name: 'Recently Released',
    description: 'New movies from the last 30 days',
    icon: 'fas fa-fire',
    populate: async () => { /* TMDB discover: primary_release_date.gte=30days */ },
  },
  {
    id: 'empty',
    name: 'Blank Collection',
    description: 'Start from scratch',
    icon: 'fas fa-plus',
    populate: async () => [],
  },
];
```

**CreateListModal flow change:**
1. User clicks "Create Collection"
2. Show template picker modal with 4-6 template cards
3. On template selection: pre-populate list name from template, fetch items in background
4. Show a loading state ("Loading templates...")
5. Confirm button creates collection with template items

**Templates are client-side only** — no Firestore collection needed. They're embedded constants that call TMDB to populate items.

### Verification steps

1. Create collection from "Best of 2026" template — confirm items are pre-populated
2. Create blank template — confirm empty list works normally
3. Verify template fetch errors show a toast (TMDB may be rate-limited)
4. Verify user can still add/remove items after template creation

---

## 5.1 — Skeleton Loaders ✅ Completed

**Risk:** 🟡 Only a spinner is shown while data loads — poor perceived performance.

**Completed:** 2026-11-28 — Reusable Skeleton component with shimmer animation, wired into home, library, and all discover tabs.

> **What changed:**
> - `src/components/skeleton/Skeleton.tsx`: reusable skeleton component
> - `src/components/skeleton/skeleton.scss`: shimmer animation with `prefers-reduced-motion` support
> - `src/pages/home/home.tsx`: skeleton rows for "Currently Watching" and "Recently Added"
> - `src/pages/library/library.tsx`: 12-card skeleton grid
> - `src/pages/discover/discover.tsx`: skeleton grids in DiscoverFeedTab, RecentlyAddedTab, RecommendationsTab
> - `src/features/discover/components/MoviesTab.tsx`, `TvTab.tsx`: removed unused `noun` prop

### What changes

| File | Action |
|------|--------|
| `src/components/skeleton/Skeleton.tsx` | **Create** |
| `src/components/skeleton/skeleton.scss` | **Create** |
| `src/pages/home/home.tsx` | **Modify** — show skeleton cards while loading |
| `src/pages/library/library.tsx` | **Modify** — show skeleton grid while loading |
| `src/pages/discover/discover.tsx` | **Modify** — show skeleton cards while loading |
| `src/features/lists/components/ListCard.tsx` | **Modify** — skeleton variant |

### Implementation details

**Skeleton component:**
```tsx
export function Skeleton({
  width = '100%',
  height = '200px',
  shape = 'rect', // 'rect' | 'circle' | 'text'
  className = '',
}: {
  width?: string;
  height?: string;
  shape?: 'rect' | 'circle' | 'text';
  className?: string;
}) {
  return (
    <div
      className={`skeleton skeleton--${shape} ${className}`}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
```

**SCSS:**
```scss
.skeleton {
  background: linear-gradient(90deg, $bg-tertiary 25%, $bg-hover 50%, $bg-tertiary 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s infinite;
  border-radius: $radius-lg;
}

.skeleton--circle {
  border-radius: $radius-full;
}

.skeleton--text {
  height: 1em;
  border-radius: $radius-sm;
}

@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

@media (prefers-reduced-motion: reduce) {
  .skeleton { animation: none; background-color: $bg-tertiary; }
}
```

**Usage in pages:**
Wherever data is loading, show skeleton placeholders matching the real card layout:

Home page — "Currently Watching" section:
```tsx
{isLoading ? (
  <div className="home__section-grid">
    {[...Array(3)].map((_, i) => (
      <Skeleton key={i} height="280px" width="180px" />
    ))}
  </div>
) : (
  <HomeSections currentlyWatching={currentlyWatching} ... />
)}
```

Library — skeleton grid matching the card columns:
```tsx
{isLoading ? (
  <div className="library__skeleton-grid">
    {[...Array(12)].map((_, i) => (
      <Skeleton key={i} height="320px" />
    ))}
  </div>
) : (
  <LibrarySections ... />
)}
```

### Verification steps

1. Reload app — confirm skeleton shimmer appears before data loads
2. Confirm skeletons match the shape/size of actual cards
3. Confirm no layout shift when skeletons are replaced by real content
4. Verify `prefers-reduced-motion` disables animation

---

## 5.3 — Rich Empty States ✅ Completed

**Risk:** 🟡 Empty states just show an icon and text — no guidance or CTAs.

**Completed:** 2026-11-28 — Extended EmptyState with secondaryAction/image/fullWidth props, improved icon/title sizing, responsive styles.

> **What changed:**
> - `src/components/empty-state/EmptyState.tsx`: added secondaryAction, image, fullWidth props
> - `src/components/empty-state/empty-state.scss`: larger icon container, action styling, responsive breakpoints
> - `src/pages/library/library.tsx`: rich EmptyState with "Discover" CTA + "Add manually" secondary action
> - Lists and rankings pages already had clean empty states — no changes needed

### What changes

| File | Action |
|------|--------|
| `src/components/empty-state/EmptyState.tsx` | **Modify** — extend props, improve layout |
| `src/components/empty-state/empty-state.scss` | **Modify** — richer styles |
| `src/pages/library/library.tsx` | **Modify** — show rich empty states |
| `src/features/lists/components/ListsPage.tsx` | **Modify** — show rich empty states |
| `src/pages/rankings/rankings.tsx` | **Modify** — show rich empty states |

### Implementation details

**Extended EmptyState props:**
```ts
type EmptyStateProps = {
  icon: string;
  title: string;
  description?: string;
  // New fields
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode; // e.g., "Learn more" link
  image?: string; // optional illustrative image/SVG
  fullWidth?: boolean; // span full container width
  className?: string;
};
```

**Rich empty state examples:**

Library — no items:
```tsx
<EmptyState
  icon="fa-film"
  title="Your library is empty"
  description="Discover movies and TV shows to add to your collection."
  action={
    <Link to="/discover" className="btn-primary">
      <i className="fas fa-compass" /> Discover
    </Link>
  }
  secondaryAction={
    <button onClick={handleOpenAddModal}>
      <i className="fas fa-plus" /> Add manually
    </button>
  }
/>
```

Collections — no collections:
```tsx
<EmptyState
  icon="fa-list"
  title="No collections yet"
  description="Organize your movies and shows into themed collections."
  action={
    <button onClick={() => setShowCreateModal(true)}>
      <i className="fas fa-plus" /> Create your first collection
    </button>
  }
/>
```

Friends — no friends:
```tsx
<EmptyState
  icon="fa-user-friends"
  title="No friends yet"
  description="Share your code with friends to connect and share collections."
  action={
    <button onClick={() => copyCodeToClipboard()}>
      <i className="fas fa-copy" /> Copy my code: {userData.code}
    </button>
  }
/>
```

**SCSS improvements:**
- Larger icon container with subtle background circle
- Better typography hierarchy
- Action buttons styled as primary/secondary
- Responsive: full-width on mobile, centered on desktop

### Verification steps

1. Navigate to library with zero items — confirm rich empty state
2. Navigate to collections with zero collections — confirm rich empty state
3. Verify action buttons are functional
4. Verify responsive layout on mobile
5. Confirm existing empty states (if any) are migrated

---

## 5.5 — Poster Image Loading UX ✅ Completed

**Risk:** 🟡 Posters load without transition, causing layout shift and jarring visual experience.

**Completed:** 2026-11-28 — Fade-in transitions, shimmer placeholders, error states via shared image cache.

> **What changed:**
> - `src/utils/imageCache.ts`: shared image state cache with `useImageState` hook + `preloadImage` utility
> - `src/components/media-tile/MediaTile.tsx`: stacked layout with placeholder + fade-in image
> - `src/components/media-tile/media-tile.scss`: opacity transition, shimmer placeholder, gradient error state with title
> - Poster component delegates to MediaTile — no changes needed

### What changes

| File | Action |
|------|--------|
| `src/components/media-tile/MediaTile.tsx` | **Modify** — add image loading states |
| `src/components/media-tile/media-tile.scss` | **Modify** — loading/blur-up styles |
| `src/components/poster/Poster.tsx` | **Modify** — same for poster component |

### Implementation details

**Image loading state tracking:**
Add a component that tracks image load states with a global cache to avoid re-fetching:

```ts
// src/utils/imageCache.ts
const imageStates = new Map<string, 'loading' | 'loaded' | 'error'>();
const observers = new Map<string, Set<() => void>>();

export function useImageState(src: string) {
  const [state, setState] = useState<ImageState>('loading');
  useEffect(() => {
    // ... subscribe to state changes
  }, [src]);
  return state;
}

export function preloadImage(src: string): void {
  const img = new Image();
  img.src = src;
  img.onload = () => updateState(src, 'loaded');
  img.onerror = () => updateState(src, 'error');
}
```

**MediaTile changes:**
```tsx
const imageState = useImageState(posterUrl);

// In render:
{hasPoster ? (
  <img
    src={posterUrl}
    alt={item.title}
    className={`media-tile__image media-tile__image--${imageState}`}
    loading="lazy"
  />
) : (
  // placeholder
)}
```

**SCSS for blur-up effect:**
```scss
.media-tile__image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: opacity 0.3s ease;
}

.media-tile__image--loading {
  opacity: 0;
}

.media-tile__image--loaded {
  opacity: 1;
}

.media-tile__placeholder {
  width: 100%;
  height: 100%;
  background: $bg-tertiary;
  animation: skeleton-shimmer 1.5s infinite;
}
```

**Fallback placeholder while loading:**
Show a blurred low-res version or gradient placeholder, then crossfade to full image when loaded.

```tsx
{hasPoster ? (
  <>
    <div className="media-tile__placeholder" />
    <img
      src={posterUrl}
      alt={item.title}
      className={`media-tile__image media-tile__image--${imageState}`}
      loading="lazy"
      onLoad={() => setImageState('loaded')}
      onError={() => setImageState('error')}
    />
  </>
) : (
  <div className="media-tile__placeholder">No Poster</div>
)}
```

**Error state:** Show a gradient placeholder with the title text instead of "No Poster" for missing posters.

### Verification steps

1. Load a page with posters — confirm smooth fade-in, no layout shift
2. Load a page without posters — confirm placeholder shown
3. Test slow network (throttle in DevTools) — confirm placeholder visible during load
4. Verify posters that fail to load show error placeholder

---

---

## Work Order & Dependencies

```
Priority 1 (Foundational — do first):
  1.2  FirestoreService modularization   → no deps (backward compatible)  ✅ Completed
  1.3  Shared delete logic extraction    → no deps                        ✅ Completed
  2.1  Firestore offline persistence     → no deps                        📋 Pending

Priority 2 (Performance — do second):
  2.2  Shared entities listener batching → depends on 1.2 complete        📋 Pending
  2.3  Virtualized lists                 → no deps                        📋 Pending

Priority 3 (UX — do third):
  4.5  Collection templates             → depends on TMDB API familiarity 📋 Pending
  5.1  Skeleton loaders                  → no deps                        ✅ Completed
  5.3  Rich empty states                 → no deps                        ✅ Completed
  5.5  Poster image loading UX           → no deps                        ✅ Completed
```

**Estimated effort:**
- 1.2: 6–8 hours (extract, refactor, test all 31 import sites) ✅ Done
- 1.3: 2 hours (extract hook, wire up home + library) ✅ Done
- 2.1: 4 hours (enable persistence, offline banner, edge case handling) 📋
- 2.2: 3 hours (batch listeners, test with many shared entities) 📋
- 2.3: 3 hours (install virtualizer, wrap grid, test scroll) 📋
- 4.5: 5 hours (template system, TMDB queries, modal flow) 📋
- 5.1: 3 hours (skeleton component, wire into pages) ✅ Done
- 5.3: 3 hours (rich empty states, wire into pages) ✅ Done
- 5.5: 3 hours (image loading states, blur-up, placeholders) ✅ Done

**Completed: ~14–16 hours | Remaining: ~15 hours**

---

## Risk Assessment

| Item | Risk | Mitigation | Status |
|------|------|------------|--------|
| 1.2 | No breaking changes (backward compat layer) | Gradual migration; all imports still work | ✅ Done |
| 1.3 | Hook API mismatch with existing code | Full signature review before extract | ✅ Done |
| 2.1 | Multiple-tab persistence conflict | Catch and log; fall back to in-memory | 📋 |
| 2.2 | >10 shared entities need batching | Grouped whereIn with 10-value batches | 📋 |
| 2.3 | Grouped views can't be virtualized | Only virtualize flat lists, keep groups | 📋 |
| 4.5 | TMDB rate limits on template fetch | Cache template results; show error toasts | 📋 |
| 5.1 | Skeleton mismatch with real layout | Use same CSS grid classes for skeletons | ✅ Done |
| 5.3 | Copywriting for empty states | Draft text before implementation | ✅ Done |
| 5.5 | Cross-browser blur performance | Test on Safari; fallback to opacity-only | ✅ Done |

---

## Post-Implementation Checklist

**Completed items (5/8):**
- [x] 1.2 FirestoreService modularization ✅
- [x] 1.3 Shared delete logic extraction ✅
- [x] 5.1 Skeleton loaders ✅
- [x] 5.3 Rich empty states ✅
- [x] 5.5 Poster image loading UX ✅

**Remaining items (3/8):**
- [ ] 2.1 Firestore offline persistence
- [ ] 2.2 Shared entities listener batching
- [ ] 2.3 Virtualized lists
- [ ] 4.5 Collection templates

**General (pending all items complete):**
- [ ] All existing unit tests pass
- [ ] `npm run build` succeeds with zero errors ✅ (verified per item)
- [ ] Manual QA on home, library, discover, collections, rankings pages
- [ ] Firestore emulator tests for security rules
- [ ] Performance benchmark: library scroll FPS (target: 60fps with 200+ items)
- [ ] Lighthouse score audit (target: >90 on performance, accessibility)
- [ ] Deploy to staging, verify all flows
- [ ] Update README with new features

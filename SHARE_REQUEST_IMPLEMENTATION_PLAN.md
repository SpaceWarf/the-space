# Share Request Feature Implementation Plan

## Overview

This plan outlines the implementation of a collection sharing feature using the `share_request` data structure. Users can share collections with friends, and recipients can accept or deny share requests through a notifications system.

---

## Phase 1: Data Model & Backend

### 1.1 Create ShareRequest Interface

**File**: `src/state/share-request.ts`

- Create `ShareRequestStatus` type: `"pending" | "accepted" | "denied"`
- Create `ShareRequest` interface extending `DbItem`:
  - `fromUserId: string` - User who sent the share request
  - `toUserId: string` - User who received the share request
  - `status: ShareRequestStatus` - Current status
  - `listId?: string` - ID of the collection being shared (optional for future ranking support)
  - `rankingId?: string` - ID of the ranking being shared (for future implementation)

### 1.2 Update Database Table Enum

**File**: `src/state/db.ts`

- Add `SHARE_REQUESTS: "share_requests"` to `DbTable` object

### 1.3 Firestore Service Methods

**File**: `src/services/firestore.ts`

#### 1.3.1 Create Share Request

```typescript
static async createShareRequest(
  listId: string,
  fromUserId: string,
  toUserId: string
): Promise<ShareRequest>
```

- Verify users are friends
- Verify list exists and belongs to `fromUserId`
- Check if share request already exists (pending or accepted)
- Create `ShareRequest` document with `status: "pending"`

#### 1.3.2 Accept Share Request

```typescript
static async acceptShareRequest(shareRequestId: string): Promise<void>
```

- Verify share request exists and is pending
- Update status to `"accepted"`
- Trigger item sync for the shared collection

#### 1.3.3 Deny Share Request

```typescript
static async denyShareRequest(shareRequestId: string): Promise<void>
```

- Verify share request exists and is pending
- Update status to `"denied"` (or soft delete)

#### 1.3.4 Unshare Collection

```typescript
static async unshareCollection(
  listId: string,
  fromUserId: string,
  toUserId: string
): Promise<void>
```

- Find accepted share request for this list between these users
- Delete the share request document (hard delete)
- Remove shared items from recipient's library

#### 1.3.5 Get Share Requests for User

```typescript
static async getShareRequestsForUser(userId: string): Promise<ShareRequest[]>
```

- Get all share requests where user is recipient (`toUserId`)
- Filter by `status: "pending"` and `deleted: false`

#### 1.3.6 Get Accepted Share Requests

```typescript
static async getAcceptedShareRequests(userId: string): Promise<ShareRequest[]>
```

- Get all share requests where user is recipient and `status: "accepted"`

#### 1.3.7 Get Share Requests by List

```typescript
static async getShareRequestsByListId(listId: string): Promise<ShareRequest[]>
```

- Get all share requests for a specific list
- Used to show share count badge

#### 1.3.8 Subscribe to Share Requests (Combined)

```typescript
static subscribeToShareRequests(
  userId: string,
  callback: (shareRequests: ShareRequest[]) => void
): Unsubscribe
```

- **Single real-time listener** for all share requests where user is recipient
- Filter by `toUserId == userId`, `deleted == false`
- Returns all share requests (pending, accepted, denied) - filter by status in application code
- **Optimization**: One snapshot instead of separate listeners for pending and accepted

#### 1.3.10 Sync Items from Shared Collection

```typescript
static async syncItemsFromSharedCollection(
  listId: string,
  recipientId: string,
  existingItems: Item[]
): Promise<void>
```

- Get list's `tmdbIds`
- Find missing items in recipient's library
- Add missing items with `sharedFromListId: listId` (not shareRequestId, since multiple requests can exist)
- Use owner's items to determine media types

#### 1.3.11 Remove Items from Shared Collection

```typescript
static async removeItemsFromSharedCollection(
  listId: string,
  recipientId: string
): Promise<void>
```

- Find all items with `sharedFromListId == listId` and `userId == recipientId`
- Mark as deleted (soft delete)

#### 1.3.12 Update Delete List Method

- When a list is deleted, mark all related share requests as deleted
- Remove shared items from all recipients' libraries

#### 1.3.13 Update Remove Friendship Method

- When friendship is removed, mark all share requests between users as deleted
- Remove shared items from both users' libraries
- Return count of shared collections for unfriend modal

### 1.4 Firestore Indexes

**File**: `firestore.indexes.json`

- Add composite indexes:
  - `toUserId` (ascending) + `deleted` (ascending) - **Primary index for single share requests listener**
  - `listId` (ascending) + `deleted` (ascending) - For fetching share requests by list (share count badge)
  - `fromUserId` (ascending) + `toUserId` (ascending) + `deleted` (ascending) - For unfriend cleanup operations
  - **Note**: Status filtering is done in application code, not in Firestore query, to minimize indexes

---

## Phase 2: State Management

### 2.1 Update Item Interface

**File**: `src/state/item.ts`

- Add `sharedFromListId?: string` - ID of the list that added this item (not shareRequestId)

### 2.2 Update DataContext Interface

**File**: `src/contexts/DataContext.ts`

- Add `shareRequests: ShareRequest[]` - All share requests for current user (pending, accepted, denied)
- Add `shareRequestsLoaded: boolean`
- Use `useMemo` in components to derive `pendingShareRequests` and `acceptedShareRequests` from `shareRequests`
- Add `refreshShareRequests: () => Promise<void>`
- **Optimization**: Single state array instead of separate arrays to minimize snapshots

### 2.3 Update DataProvider

**File**: `src/contexts/DataProvider.tsx`

- Add state for `shareRequests` (all), `shareRequestsLoaded`
- Use `useMemo` to derive `pendingShareRequests` and `acceptedShareRequests` from `shareRequests`
- Set up **single real-time listener** for all share requests (filtered in app code)
- Update `loading` computation to include share request loaded flag
- Implement item syncing when share requests are accepted (triggered on status change)
- Implement item removal when share requests are denied/unshared
- **Optimization**: Instead of individual listeners for each shared list, use the existing `subscribeToLists` which already listens to owned lists. For shared lists, detect changes by comparing `tmdbIds` arrays and sync items only when changes are detected (event-driven, not per-list listeners)

### 2.4 Update subscribeToLists Method

**File**: `src/services/firestore.ts`

- Merge owned lists with accepted shared lists
- **Optimization**: Use existing owned lists listener (already exists)
- For shared lists: Fetch list documents when share requests are accepted (one-time fetch)
- **Do NOT create individual listeners for each shared list** - this would create too many snapshots
- Instead: In DataProvider, compare previous `tmdbIds` with current `tmdbIds` for shared lists and sync items when changes are detected (event-driven approach)
- This uses the existing lists listener and only triggers syncs when actual changes occur

---

## Phase 3: UI Components

### 3.1 Share Collection Modal

**File**: `src/features/lists/components/ShareListModal.tsx` (refactor existing)

- Display list of friends
- Show which friends the collection is already shared with
- "Share" button for unshared friends
- "Unshare" button for already shared friends
- Search/filter friends
- Badge showing share count

### 3.2 Notifications Dropdown

**File**: `src/components/notifications/NotificationsDropdown.tsx` (new)

- Dropdown component for header
- Display pending share requests
- Show sender name and collection name
- "Accept" and "Deny" buttons for each request
- Empty state when no notifications
- Badge count on header icon

### 3.3 Update Header Component

**File**: `src/components/header/Header.tsx`

- Add notifications dropdown button next to profile
- Show badge count for pending share requests
- Integrate `NotificationsDropdown` component

### 3.4 Update ListCard Component

**File**: `src/features/lists/components/ListCard.tsx`

- Add shared indicator badge with sender's initials
- Show share count badge on share button
- Hide edit/delete options for shared lists
- Add "Remove" option for shared lists

### 3.5 Update ListDetailHeader Component

**File**: `src/pages/list-detail/components/ListDetailHeader.tsx`

- Add shared indicator badge with sender's initials
- Show share count badge on share button
- Disable editing for shared lists
- Add "Remove from Collections" button for shared lists

### 3.6 Update Lists Page

**File**: `src/pages/lists/lists.tsx`

- Merge owned lists with accepted shared lists
- Pass `isShared`, `sharedBy`, and `shareRequestId` to `ListCard`
- Handle share/unshare actions

### 3.7 Update ListDetail Page

**File**: `src/pages/list-detail/list-detail.tsx`

- Detect if list is shared
- Show shared indicator
- Disable editing for shared lists
- Add "Remove from Collections" button

### 3.8 Update UnfriendModal

**File**: `src/features/profile/components/UnfriendModal.tsx`

- Show count of shared collections between users
- Count in both directions (user → friend, friend → user)

---

## Phase 4: Item Syncing & Library Integration

### 4.1 Auto-Sync Items on Share Acceptance

**File**: `src/contexts/DataProvider.tsx`

- When share request is accepted, automatically sync missing items
- Mark items with `sharedFromListId`

### 4.2 Auto-Sync Items When Collection Updates

**File**: `src/contexts/DataProvider.tsx`

- **Optimization**: Use event-driven approach instead of per-list listeners
- Track previous `tmdbIds` for each shared collection in a `Map<listId, number[]>`
- When `lists` array updates (from existing `subscribeToLists`), compare shared lists' `tmdbIds` with previous values
- Only sync items when `tmdbIds` actually change (new items added)
- This leverages the existing lists snapshot and avoids creating additional listeners

### 4.3 Update Poster Component

**File**: `src/components/poster/Poster.tsx`

- Show shared badge for items with `sharedFromListId`
- Disable delete button for shared items
- Disable "Add to List" button for shared items
- Add "Add to My Library" button for shared items (removes shared status)

### 4.4 Update Library Page

**File**: `src/pages/library/library.tsx`

- Create `sharedByMap` to map item IDs to users who shared them
- Pass `sharedByMap` to `LibrarySections`
- Prevent deletion of shared items

### 4.5 Update LibrarySections Component

**File**: `src/features/library/components/LibrarySections.tsx`

- Pass `sharedBy` prop to `Poster` components

---

## Phase 5: Real-Time Updates

### 5.1 List Updates

- When owner adds/removes items from shared collection, recipients see updates in real-time
- **Optimization**: Use existing `subscribeToLists` listener (already includes shared lists via merge)
- No additional listeners needed - shared lists are fetched and merged with owned lists

### 5.2 Item Syncing

- **Optimization**: Event-driven syncing instead of per-list listeners
- Track previous `tmdbIds` for each shared collection
- When lists update, compare shared lists' `tmdbIds` with previous values
- Only sync when changes are detected (new items added)
- Remove items when they're removed from shared collections (if they were added via sharing)
- This minimizes database reads by only syncing on actual changes

### 5.3 Share Request Updates

- **Single real-time listener** for all share requests (pending, accepted, denied)
- Filter by status in application code using `useMemo`
- This uses one snapshot instead of multiple

---

## Phase 6: Edge Cases & Cleanup

### 6.1 Collection Deletion

- When owner deletes collection, mark all related share requests as deleted
- Remove shared items from all recipients' libraries

### 6.2 Unfriending

- When users unfriend, mark all share requests between them as deleted
- Remove shared items from both users' libraries
- Show count in unfriend confirmation modal

### 6.3 Share Request Cleanup

- Handle duplicate share requests
- Prevent sharing same collection twice to same user
- Handle case where friend relationship is removed after share request is sent

### 6.4 Item Cleanup

- When unsharing, remove items that were added via that shared collection
- Handle case where user adds shared item to their library (removes shared status)

---

## Phase 7: Polish & Testing

### 7.1 Loading States

- Add loading states to share modal
- Add loading states to notifications dropdown
- Add loading states to accept/deny actions

### 7.2 Error Handling

- Handle errors in share/unshare operations
- Handle errors in accept/deny operations
- Show user-friendly error messages

### 7.3 Toast Notifications

- Success toast when sharing collection
- Success toast when accepting share request
- Success toast when adding shared item to library

### 7.4 Accessibility

- ARIA labels for all buttons and modals
- Keyboard navigation support
- Screen reader support

### 7.5 Testing

- Test sharing flow end-to-end
- Test accepting/denying share requests
- Test real-time updates
- Test item syncing
- Test edge cases (unfriend, delete collection, etc.)

---

## Technical Considerations

### Data Structure

- Use `share_request` collection with status-based workflow
- Share requests can be pending, accepted, or denied
- Only accepted share requests result in visible shared collections

### Real-Time Updates

- **Optimization Strategy**: Minimize snapshot listeners
- Use **single listener** for all share requests (filter by status in app code)
- Use **existing `subscribeToLists` listener** for list updates (already handles owned + shared lists)
- **Event-driven item syncing**: Compare previous vs current `tmdbIds` to detect changes, only sync when needed
- Avoid creating individual listeners for each shared list document
- **Total snapshots for sharing feature: 1 (share requests listener) + leverages existing lists listener**

### Item Tracking

- Use `sharedFromListId` on items (not `shareRequestId`) to handle multiple share requests for same list
- When unsharing, remove all items with matching `sharedFromListId`

### Performance

- **Minimize Firestore Snapshots**:
  - Use single listener for all share requests (filter in app code)
  - Leverage existing `subscribeToLists` listener instead of creating per-list listeners
  - Use event-driven item syncing (compare previous vs current state) instead of per-list listeners
  - **Total additional snapshots: 1 (share requests listener)**
- Batch item creation when syncing
- Use composite indexes for efficient queries
- Minimize unnecessary re-renders with proper memoization
- Only sync items when actual changes are detected (not on every list update)

### Security

- Verify friendship before allowing share requests
- Verify list ownership before sharing
- Verify user authorization before accepting/denying requests

---

## File Structure

```
src/
├── state/
│   ├── share-request.ts (new)
│   └── db.ts (update)
├── services/
│   └── firestore.ts (add share request methods)
├── contexts/
│   ├── DataContext.ts (update)
│   └── DataProvider.tsx (update)
├── components/
│   ├── header/
│   │   └── Header.tsx (update)
│   └── notifications/
│       ├── NotificationsDropdown.tsx (new)
│       └── styles/
│           └── notifications-dropdown.scss (new)
├── features/
│   ├── lists/
│   │   ├── components/
│   │   │   ├── ShareListModal.tsx (refactor)
│   │   │   └── ListCard.tsx (update)
│   │   └── styles/
│   │       └── share-list-modal.scss (update)
│   └── profile/
│       └── components/
│           └── UnfriendModal.tsx (update)
└── pages/
    ├── lists/
    │   └── lists.tsx (update)
    └── list-detail/
        ├── list-detail.tsx (update)
        └── components/
            └── ListDetailHeader.tsx (update)
```

---

## Implementation Order

1. **Phase 1**: Data model and backend methods
2. **Phase 2**: State management and data loading
3. **Phase 3.1-3.2**: Share modal and notifications dropdown
4. **Phase 3.3-3.8**: UI updates for lists and collections
5. **Phase 4**: Item syncing and library integration
6. **Phase 5**: Real-time updates
7. **Phase 6**: Edge cases and cleanup
8. **Phase 7**: Polish and testing

---

## Notes

- Share requests use a request/accept workflow (unlike the previous direct sharing approach)
- Notifications system provides better UX for managing share requests
- Item syncing happens automatically when collections are shared or updated
- Shared items can be "adopted" into user's library, removing shared status
- All sharing operations respect friendship relationships

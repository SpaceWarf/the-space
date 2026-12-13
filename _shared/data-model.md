# Data model - Firestore collections and their types

Collection names are defined once, in `DbTable` (`src/state/db.ts`). Every persisted document extends `DbItem` (`id`, `createdAt`, `updatedAt`, `deleted`).

## Collections

| Collection (`DbTable` key) | Document type | Type file | Written by |
|---|---|---|---|
| `users` (`USERS`) | `User` | `src/state/user.ts` | `userService.ts`, `AuthProvider` |
| `items` (`ITEMS`) | `Item` | `src/state/item.ts` | `itemService.ts` |
| `lists` (`LISTS`) | `List` | `src/state/list.ts` | `listService.ts` |
| `rankings` (`RANKINGS`) | `Ranking` | `src/state/ranking.ts` | `rankingService.ts` |
| `friend_requests` (`FRIEND_REQUESTS`) | `FriendRequest` | `src/state/friend-request.ts` | `userService.ts` |
| `share_requests` (`SHARE_REQUESTS`) | `ShareRequest` | `src/state/share-request.ts` | `listService.ts`, `rankingService.ts` |
| `notifications` (`NOTIFICATIONS`) | `Notification` | `src/state/notification.ts` | `notificationService.ts` |
| `import_requests` (`IMPORT_REQUESTS`) | `ImportRequest` | `src/state/import-request.ts` | `importRequestService.ts` |
| `item_delete_locks` (`ITEM_DELETE_LOCKS`) | `ItemDeleteLock` | `src/state/item-delete-lock.ts` | `itemService.ts` |
| `announcements` (`ANNOUNCEMENTS`) | `Announcement` | `src/state/announcement.ts` | `notificationService.ts` |
| `saved_filters` (`SAVED_FILTERS`) | `SavedFilter` | `src/state/saved-filter.ts` | `savedFilterService.ts` |

### `List` shape

`List` extends `DbItem` with: `userId`, `name`, optional `description?: string` (plain text, one line; empty renders as absent — task 018), `items: ListItemMetadata[]`, optional `pinned?: boolean`. `ListItemMetadata` (in `src/state/list.ts`) is the minimal per-entry shape: `tmdbId`, `posterPath`, `title`, `mediaType`, `releaseDate`, `genres`, plus optional `runtime`, `episodeRunTime`, `voteAverage`, `seasonNumber`. Optional fields are omitted (not written as `undefined`) when absent; `firestore.rules` does not schema-validate, so new optional fields need no rules change.

## Client-side types (no collection)

`src/state/` also holds types for data that never lands in Firestore directly: `auth.ts` (auth context), `tmdb.ts` (TMDB API shapes), `seerr.ts` (Seerr status/result types), `discover.ts` (filters/sort), `mediaDisplay.ts`, `spinner.ts`.

## Rules

- Add a collection by adding its `DbTable` key and document type first; services follow the type.
- `firestore.rules`: any authenticated user may write any document (personal app, trust-based). Indexes in `firestore.indexes.json`.

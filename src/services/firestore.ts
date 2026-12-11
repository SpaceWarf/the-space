// Import services for delegation
import { UserService, FriendService } from "./userService";
import { ItemService, DeleteLockService } from "./itemService";
import { ListService, ShareService } from "./listService";
import { RankingService } from "./rankingService";
import { NotificationService, AnnouncementService } from "./notificationService";
import { ImportRequestService } from "./importRequestService";
import { SavedFilterService } from "./savedFilterService";

// Re-export individual services for direct imports
export { UserService, FriendService } from "./userService";
export { ItemService, DeleteLockService } from "./itemService";
export { ListService, ShareService } from "./listService";
export { RankingService } from "./rankingService";
export { NotificationService, AnnouncementService } from "./notificationService";
export { ImportRequestService } from "./importRequestService";
export { SavedFilterService } from "./savedFilterService";

// Backward-compat: keep FirestoreService class that delegates to the new modules
export class FirestoreService {
  // =========================================================================
  // USER METHODS
  // =========================================================================

  static async getUser(userId: string): Promise<import("../state/user").User | null> {
    return UserService.getUser(userId);
  }

  static subscribeToUser(
    userId: string,
    callback: (user: import("../state/user").User | null) => void
  ): import("firebase/firestore").Unsubscribe {
    return UserService.subscribeToUser(userId, callback);
  }

  static async setUser(userId: string, userData: Partial<import("../state/user").User>): Promise<void> {
    return UserService.setUser(userId, userData);
  }

  static async getUsers(
    ...queryConstraints: import("firebase/firestore").QueryConstraint[]
  ): Promise<import("../state/user").User[]> {
    return UserService.getUsers(...queryConstraints);
  }

  static async getUsersByField(
    field: keyof import("../state/user").User,
    value: unknown
  ): Promise<import("../state/user").User[]> {
    return UserService.getUsersByField(field, value);
  }

  static async isFriendCodeUnique(code: string): Promise<boolean> {
    return UserService.isFriendCodeUnique(code);
  }

  static async generateUniqueFollowCode(
    maxRetries?: number
  ): Promise<string> {
    return UserService.generateUniqueFollowCode(maxRetries);
  }

  static async createUser(
    userId: string,
    name: string,
    code?: string
  ): Promise<import("../state/user").User> {
    return UserService.createUser(userId, name, code);
  }

  static async getUserByCode(code: string): Promise<import("../state/user").User | null> {
    return UserService.getUserByCode(code);
  }

  // =========================================================================
  // ITEM METHODS
  // =========================================================================

  static async getItems(
    userId: string,
    ...queryConstraints: import("firebase/firestore").QueryConstraint[]
  ): Promise<import("../state/item").Item[]> {
    return ItemService.getItems(userId, ...queryConstraints);
  }

  static subscribeToItems(
    userId: string,
    callback: (items: import("../state/item").Item[]) => void
  ): import("firebase/firestore").Unsubscribe {
    return ItemService.subscribeToItems(userId, callback);
  }

  static async getItem(itemId: string): Promise<import("../state/item").Item | null> {
    return ItemService.getItem(itemId);
  }

  static async createItem(
    userId: string,
    itemData: Omit<
      import("../state/item").Item,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    >
  ): Promise<import("../state/item").Item> {
    return ItemService.createItem(userId, itemData);
  }

  static async updateItem(
    itemId: string,
    itemData: Partial<import("../state/item").Item>
  ): Promise<void> {
    return ItemService.updateItem(itemId, itemData);
  }

  static async deleteItem(itemId: string): Promise<void> {
    return ItemService.deleteItem(itemId);
  }

  /**
   * One-time migration: backfills watchedAt on items already marked watched
   * that predate the attribute (sets watchedAt = updatedAt). Idempotent.
   */
  static async backfillWatchedAt(): Promise<number> {
    return ItemService.backfillWatchedAt();
  }

  // =========================================================================
  // DELETE LOCK METHODS
  // =========================================================================

  static async getDeleteLock(tmdbId: number): Promise<import("../state/item-delete-lock").ItemDeleteLock | null> {
    return DeleteLockService.getDeleteLock(tmdbId);
  }

  static async incrementDeleteLock(tmdbId: number): Promise<void> {
    return DeleteLockService.incrementDeleteLock(tmdbId);
  }

  static async decrementDeleteLock(tmdbId: number): Promise<void> {
    return DeleteLockService.decrementDeleteLock(tmdbId);
  }

  static async updateDeleteLockAdminStatus(
    tmdbId: number,
    adminLocked: boolean
  ): Promise<void> {
    return DeleteLockService.updateDeleteLockAdminStatus(tmdbId, adminLocked);
  }

  static async getAdminLockedItems(): Promise<import("../state/item-delete-lock").ItemDeleteLock[]> {
    return DeleteLockService.getAdminLockedItems();
  }

  static async getAllItemsByTmdbId(tmdbId: number): Promise<import("../state/item").Item[]> {
    return DeleteLockService.getAllItemsByTmdbId(tmdbId);
  }

  static async getAllLibraryItems(): Promise<import("../state/item").Item[]> {
    return DeleteLockService.getAllLibraryItems();
  }

  static async syncDeleteLockCount(tmdbId: number): Promise<number> {
    return DeleteLockService.syncDeleteLockCount(tmdbId);
  }

  static async resetDeleteLockCount(tmdbId: number): Promise<void> {
    return DeleteLockService.resetDeleteLockCount(tmdbId);
  }

  // =========================================================================
  // LIST METHODS
  // =========================================================================

  static async getLists(
    userId: string,
    ...queryConstraints: import("firebase/firestore").QueryConstraint[]
  ): Promise<import("../state/list").List[]> {
    return ListService.getLists(userId, ...queryConstraints);
  }

  static subscribeToLists(
    userId: string,
    callback: (lists: import("../state/list").List[]) => void,
    acceptedShareRequests?: import("../state/share-request").ShareRequest[]
  ): import("firebase/firestore").Unsubscribe {
    return ListService.subscribeToLists(userId, callback, acceptedShareRequests);
  }

  static async getList(listId: string): Promise<import("../state/list").List | null> {
    return ListService.getList(listId);
  }

  static async createList(
    userId: string,
    listData: Omit<
      import("../state/list").List,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    >
  ): Promise<import("../state/list").List> {
    return ListService.createList(userId, listData);
  }

  static async updateList(
    listId: string,
    listData: Partial<import("../state/list").List>
  ): Promise<void> {
    return ListService.updateList(listId, listData);
  }

  static async deleteList(listId: string): Promise<void> {
    return ListService.deleteList(listId);
  }

  // =========================================================================
  // RANKING METHODS
  // =========================================================================

  static async getRankings(
    userId: string,
    ...queryConstraints: import("firebase/firestore").QueryConstraint[]
  ): Promise<import("../state/ranking").Ranking[]> {
    return RankingService.getRankings(userId, ...queryConstraints);
  }

  static subscribeToRankings(
    userId: string,
    callback: (rankings: import("../state/ranking").Ranking[]) => void,
    acceptedShareRequests?: import("../state/share-request").ShareRequest[]
  ): import("firebase/firestore").Unsubscribe {
    return RankingService.subscribeToRankings(userId, callback, acceptedShareRequests);
  }

  static async getRanking(rankingId: string): Promise<import("../state/ranking").Ranking | null> {
    return RankingService.getRanking(rankingId);
  }

  static subscribeToRanking(
    rankingId: string,
    callback: (ranking: import("../state/ranking").Ranking | null) => void
  ): import("firebase/firestore").Unsubscribe {
    return RankingService.subscribeToRanking(rankingId, callback);
  }

  static async createRanking(
    userId: string,
    rankingData: Omit<
      import("../state/ranking").Ranking,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    >
  ): Promise<import("../state/ranking").Ranking> {
    return RankingService.createRanking(userId, rankingData);
  }

  static async updateRanking(
    rankingId: string,
    rankingData: Partial<import("../state/ranking").Ranking>
  ): Promise<void> {
    return RankingService.updateRanking(rankingId, rankingData);
  }

  static async deleteRanking(rankingId: string): Promise<void> {
    return RankingService.deleteRanking(rankingId);
  }

  static addUnrankedItemToRanking(
    rankingId: string,
    itemMetadata: import("../state/list").ListItemMetadata
  ): Promise<void> {
    return RankingService.addUnrankedItemToRanking(rankingId, itemMetadata);
  }

  static removeItemFromRanking(
    rankingId: string,
    itemIdentity: {
      tmdbId: number;
      mediaType: "movie" | "tv";
      seasonNumber?: number;
    }
  ): Promise<void> {
    return RankingService.removeItemFromRanking(rankingId, itemIdentity);
  }

  static async getRecipientRankings(
    parentRankingId: string
  ): Promise<import("../state/ranking").Ranking[]> {
    return RankingService.getRecipientRankings(parentRankingId);
  }

  static getRecipientRanking(
    userId: string,
    parentRankingId: string
  ): Promise<import("../state/ranking").Ranking | null> {
    return RankingService.getRecipientRanking(userId, parentRankingId);
  }

  static subscribeToRecipientRankings(
    parentRankingId: string,
    callback: (rankings: import("../state/ranking").Ranking[]) => void
  ): import("firebase/firestore").Unsubscribe {
    return RankingService.subscribeToRecipientRankings(parentRankingId, callback);
  }

  static syncRankingToRecipients(parentRankingId: string): Promise<void> {
    return RankingService.syncRankingToRecipients(parentRankingId);
  }

  static getOrCreateRecipientRanking(
    userId: string,
    parentRankingId: string,
    parentRanking: import("../state/ranking").Ranking
  ): Promise<import("../state/ranking").Ranking> {
    return RankingService.getOrCreateRecipientRanking(userId, parentRankingId, parentRanking);
  }

  static syncCollectionToRankings(
    listId: string,
    addedItemMetadata?: import("../state/list").ListItemMetadata,
    removedItemMetadata?: import("../state/list").ListItemMetadata
  ): Promise<void> {
    return RankingService.syncCollectionToRankings(listId, addedItemMetadata, removedItemMetadata);
  }

  // =========================================================================
  // FRIEND METHODS
  // =========================================================================

  static async createFriendRequest(
    fromUserId: string,
    toUserId: string
  ): Promise<import("../state/friend-request").FriendRequest> {
    return FriendService.createFriendRequest(fromUserId, toUserId);
  }

  static async getFriendRequest(
    fromUserId: string,
    toUserId: string
  ): Promise<import("../state/friend-request").FriendRequest | null> {
    return FriendService.getFriendRequest(fromUserId, toUserId);
  }

  static async getFriendRequests(
    userId: string,
    status?: import("../state/friend-request").FriendRequest["status"]
  ): Promise<import("../state/friend-request").FriendRequest[]> {
    return FriendService.getFriendRequests(userId, status);
  }

  static async acceptFriendRequest(
    requestId: string,
    _fromUserId: string,
    _toUserId: string
  ): Promise<void> {
    return FriendService.acceptFriendRequest(requestId, _fromUserId, _toUserId);
  }

  static async denyFriendRequest(
    requestId: string,
    _fromUserId: string,
    _toUserId: string
  ): Promise<void> {
    return FriendService.denyFriendRequest(requestId, _fromUserId, _toUserId);
  }

  static async cancelFriendRequest(requestId: string): Promise<void> {
    return FriendService.cancelFriendRequest(requestId);
  }

  static async getFriendship(
    userId1: string,
    userId2: string
  ): Promise<import("../state/friend-request").FriendRequest | null> {
    return FriendService.getFriendship(userId1, userId2);
  }

  static async getFriendships(
    userId: string
  ): Promise<import("../state/friend-request").FriendRequest[]> {
    return FriendService.getFriendships(userId);
  }

  static async removeFriendship(
    userId1: string,
    userId2: string
  ): Promise<{ userToFriend: number; friendToUser: number }> {
    return FriendService.removeFriendship(userId1, userId2);
  }

  static subscribeToFriendRequestCount(
    userId: string,
    callback: (count: number) => void
  ): import("firebase/firestore").Unsubscribe {
    return FriendService.subscribeToFriendRequestCount(userId, callback);
  }

  static subscribeToFriendRequests(
    userId: string,
    callback: (requests: import("../state/friend-request").FriendRequest[]) => void
  ): import("firebase/firestore").Unsubscribe {
    return FriendService.subscribeToFriendRequests(userId, callback);
  }

  static subscribeToFriendships(
    userId: string,
    callback: (friendships: import("../state/friend-request").FriendRequest[]) => void
  ): import("firebase/firestore").Unsubscribe {
    return FriendService.subscribeToFriendships(userId, callback);
  }

  // =========================================================================
  // SHARE METHODS
  // =========================================================================

  static async createShareRequest(
    listId: string | undefined,
    rankingId: string | undefined,
    fromUserId: string,
    toUserId: string
  ): Promise<import("../state/share-request").ShareRequest> {
    return ShareService.createShareRequest(listId, rankingId, fromUserId, toUserId);
  }

  static async getShareRequest(
    listId: string | undefined,
    rankingId: string | undefined,
    fromUserId: string,
    toUserId: string
  ): Promise<import("../state/share-request").ShareRequest | null> {
    return ShareService.getShareRequest(listId, rankingId, fromUserId, toUserId);
  }

  static async acceptShareRequest(shareRequestId: string): Promise<void> {
    return ShareService.acceptShareRequest(shareRequestId);
  }

  static async denyShareRequest(shareRequestId: string): Promise<void> {
    return ShareService.denyShareRequest(shareRequestId);
  }

  static async unshareCollection(
    listId: string | undefined,
    rankingId: string | undefined,
    fromUserId: string,
    toUserId: string
  ): Promise<void> {
    return ShareService.unshareCollection(listId, rankingId, fromUserId, toUserId);
  }

  static async getShareRequestsForUser(
    userId: string
  ): Promise<import("../state/share-request").ShareRequest[]> {
    return ShareService.getShareRequestsForUser(userId);
  }

  static async getAcceptedShareRequests(
    userId: string
  ): Promise<import("../state/share-request").ShareRequest[]> {
    return ShareService.getAcceptedShareRequests(userId);
  }

  static async getShareRequestsByListId(
    listId: string
  ): Promise<import("../state/share-request").ShareRequest[]> {
    return ShareService.getShareRequestsByListId(listId);
  }

  static async getShareRequestsByRankingId(
    rankingId: string
  ): Promise<import("../state/share-request").ShareRequest[]> {
    return ShareService.getShareRequestsByRankingId(rankingId);
  }

  static subscribeToShareRequests(
    userId: string,
    callback: (shareRequests: import("../state/share-request").ShareRequest[]) => void
  ): import("firebase/firestore").Unsubscribe {
    return ShareService.subscribeToShareRequests(userId, callback);
  }

  // =========================================================================
  // NOTIFICATION METHODS
  // =========================================================================

  static async getNotifications(
    userId: string,
    ...queryConstraints: import("firebase/firestore").QueryConstraint[]
  ): Promise<import("../state/notification").Notification[]> {
    return NotificationService.getNotifications(userId, ...queryConstraints);
  }

  static subscribeToNotifications(
    userId: string,
    callback: (notifications: import("../state/notification").Notification[]) => void
  ): import("firebase/firestore").Unsubscribe {
    return NotificationService.subscribeToNotifications(userId, callback);
  }

  static async dismissNotification(notificationId: string): Promise<void> {
    return NotificationService.dismissNotification(notificationId);
  }

  // =========================================================================
  // IMPORT REQUEST METHODS
  // =========================================================================

  static async createImportRequest(
    userId: string,
    tmdbId: number,
    mediaType: "movie" | "tv",
    seasonNumber?: number
  ): Promise<import("../state/import-request").ImportRequest> {
    return ImportRequestService.createImportRequest(userId, tmdbId, mediaType, seasonNumber);
  }

  static async getImportRequestsByTmdbId(
    tmdbId: number,
    mediaType: "movie" | "tv"
  ): Promise<import("../state/import-request").ImportRequest[]> {
    return ImportRequestService.getImportRequestsByTmdbId(tmdbId, mediaType);
  }

  static async getImportRequestsByUserId(
    userId: string
  ): Promise<import("../state/import-request").ImportRequest[]> {
    return ImportRequestService.getImportRequestsByUserId(userId);
  }

  static async deleteImportRequest(importRequestId: string): Promise<void> {
    return ImportRequestService.deleteImportRequest(importRequestId);
  }

  static async deleteImportRequestsByItem(
    tmdbId: number,
    mediaType: "movie" | "tv",
    seasonNumber: number | undefined,
    userId: string
  ): Promise<void> {
    return ImportRequestService.deleteImportRequestsByItem(tmdbId, mediaType, seasonNumber, userId);
  }

  // =========================================================================
  // ANNOUNCEMENT METHODS
  // =========================================================================

  static async getActiveAnnouncement(): Promise<import("../state/announcement").Announcement | null> {
    return AnnouncementService.getActiveAnnouncement();
  }

  static async setAnnouncement(message: string): Promise<import("../state/announcement").Announcement> {
    return AnnouncementService.setAnnouncement(message);
  }

  static async clearAnnouncement(): Promise<void> {
    return AnnouncementService.clearAnnouncement();
  }

  static subscribeToAnnouncement(
    callback: (announcement: import("../state/announcement").Announcement | null) => void
  ): import("firebase/firestore").Unsubscribe {
    return AnnouncementService.subscribeToAnnouncement(callback);
  }

  // =========================================================================
  // SAVED FILTER METHODS
  // =========================================================================

  static subscribeToSavedFilters(
    userId: string,
    callback: (savedFilters: import("../state/saved-filter").SavedFilter[]) => void
  ): import("firebase/firestore").Unsubscribe {
    return SavedFilterService.subscribeToSavedFilters(userId, callback);
  }

  static async createSavedFilter(
    userId: string,
    name: string,
    filters: import("../state/saved-filter").SavedFilterSnapshot
  ): Promise<import("../state/saved-filter").SavedFilter> {
    return SavedFilterService.createSavedFilter(userId, name, filters);
  }

  static async deleteSavedFilter(savedFilterId: string): Promise<void> {
    return SavedFilterService.deleteSavedFilter(savedFilterId);
  }
}

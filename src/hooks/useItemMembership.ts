import { useCallback } from "react";
import { FirestoreService } from "../services/firestore";
import { TmdbService } from "../services/tmdb";
import { ErrorHandler } from "../utils/errorHandler";
import type { Item, ItemStatus } from "../state/item";
import {
  extractListItemMetadata,
  listItemMatchesItem,
  type ItemIdentity,
  type ListItemMetadata,
} from "../state/list";
import type { User } from "../state/user";
import { useToast } from "./useToast";

/**
 * User-facing messages thrown by the membership operations. Pages whose
 * modals display a different wording (e.g. "Collection not found" instead of
 * "List not found") override the relevant keys so user-visible text is
 * preserved exactly.
 */
export type ItemMembershipMessages = {
  /** Thrown when there is no authenticated user */
  notAuthenticated: string;
  /** Thrown when the target collection cannot be fetched */
  listNotFound: string;
  /** Thrown when the item is already in the target collection */
  alreadyInList: string;
  /** Thrown when the item cannot be resolved in the source */
  itemNotFound: string;
};

const DEFAULT_MESSAGES: ItemMembershipMessages = {
  notAuthenticated: "User not authenticated",
  listNotFound: "List not found",
  alreadyInList: "This item is already in the collection",
  itemNotFound: "Item not found in library",
};

type UseItemMembershipOptions = {
  /** The user's library items (used to resolve library item ids to identity) */
  items: Item[];
  /** The current user (null when not authenticated) */
  userData: User | null;
  /** Refreshes the library items cache */
  refreshItems?: () => Promise<void>;
  /** Refreshes the collections cache */
  refreshLists?: () => Promise<void>;
  /** Refreshes the rankings cache */
  refreshRankings?: () => Promise<void>;
  /** Overrides for the user-visible error messages */
  messages?: Partial<ItemMembershipMessages>;
};

/**
 * Result of {@link useItemMembership}.
 */
export type ItemMembershipHandlers = {
  /** Updates a library item's watch status (toasts on failure) */
  handleStatusChange: (itemId: string, newStatus: ItemStatus) => Promise<void>;
  /** Adds a library item (by library id) to a collection */
  addLibraryItemToList: (listId: string, itemId: string) => Promise<void>;
  /** Removes a library item (by library id) from a collection */
  removeLibraryItemFromList: (listId: string, itemId: string) => Promise<void>;
  /** Adds a library item (by library id) to a ranking's unranked items */
  addLibraryItemToRanking: (rankingId: string, itemId: string) => Promise<void>;
  /** Removes a library item (by library id) from a ranking */
  removeLibraryItemFromRanking: (rankingId: string, itemId: string) => Promise<void>;
  /** Adds resolved metadata to a target collection (duplicate-guarded, ranking-synced) */
  addIdentityToList: (listId: string, metadata: ListItemMetadata) => Promise<void>;
  /** Removes an identity from a target collection (ranking-synced) */
  removeIdentityFromList: (listId: string, identity: ItemIdentity) => Promise<void>;
  /** Adds metadata to a ranking's unranked items */
  addIdentityToRanking: (rankingId: string, metadata: ListItemMetadata) => Promise<void>;
  /** Removes an identity from a ranking */
  removeIdentityFromRanking: (rankingId: string, identity: ItemIdentity) => Promise<void>;
  /** Enriches an identity from TMDB and creates it in the library */
  addIdentityToLibrary: (identity: ItemIdentity, metadata: ListItemMetadata | undefined) => Promise<void>;
};

/**
 * Shared item-membership handlers for the Home, Library, List Detail, and
 * Ranking Detail pages. All tmdbId+seasonNumber identity matching routes
 * through {@link listItemMatchesItem} so the semantics cannot drift between
 * pages. Firestore writes, refreshes, and error toasts match the behavior the
 * pages previously carried inline.
 */
export function useItemMembership({
  items,
  userData,
  refreshItems,
  refreshLists,
  refreshRankings,
  messages,
}: UseItemMembershipOptions): ItemMembershipHandlers {
  const toast = useToast();
  const msgs: ItemMembershipMessages = { ...DEFAULT_MESSAGES, ...messages };

  /**
   * Updates a library item's watch status.
   */
  const handleStatusChange = useCallback(
    async (itemId: string, newStatus: ItemStatus) => {
      try {
        await FirestoreService.updateItem(itemId, { status: newStatus });
        await refreshItems?.();
      } catch (error) {
        const errorMessage = ErrorHandler.handle(error, "Update Item Status");
        toast(errorMessage, "error");
      }
    },
    [refreshItems, toast]
  );

  /**
   * Resolves a library item by id, enforcing the authentication guard.
   */
  const requireLibraryItem = useCallback(
    (itemId: string): Item => {
      if (!userData) {
        throw new Error(msgs.notAuthenticated);
      }
      const item = items.find((i) => i.id === itemId);
      if (!item) {
        throw new Error(msgs.itemNotFound);
      }
      return item;
    },
    [items, userData, msgs.notAuthenticated, msgs.itemNotFound]
  );

  /**
   * Adds a library item to a collection (duplicate-guarded, ranking-synced).
   */
  const addLibraryItemToList = useCallback(
    async (listId: string, itemId: string) => {
      const item = requireLibraryItem(itemId);

      // Fetch the latest list to check current membership.
      const currentList = await FirestoreService.getList(listId);
      if (!currentList) {
        throw new Error(msgs.listNotFound);
      }

      const isAlreadyInList = currentList.items.some((listItem) =>
        listItemMatchesItem(listItem, item)
      );
      if (isAlreadyInList) {
        throw new Error(msgs.alreadyInList);
      }

      const itemMetadata = extractListItemMetadata(item);
      await FirestoreService.updateList(listId, {
        items: [...currentList.items, itemMetadata],
      });

      // Keep any linked rankings in sync.
      await FirestoreService.syncCollectionToRankings(listId, itemMetadata);

      await refreshLists?.();
    },
    [requireLibraryItem, msgs.listNotFound, msgs.alreadyInList, refreshLists]
  );

  /**
   * Removes a library item from a collection (ranking-synced).
   */
  const removeLibraryItemFromList = useCallback(
    async (listId: string, itemId: string) => {
      const item = requireLibraryItem(itemId);

      // Fetch the latest list to remove from current state.
      const currentList = await FirestoreService.getList(listId);
      if (!currentList) {
        throw new Error(msgs.listNotFound);
      }

      const remainingItems = currentList.items.filter(
        (listItem) => !listItemMatchesItem(listItem, item)
      );
      const removedItemMetadata = currentList.items.find((listItem) =>
        listItemMatchesItem(listItem, item)
      );

      await FirestoreService.updateList(listId, {
        items: remainingItems,
      });

      // Keep any linked rankings in sync.
      if (removedItemMetadata) {
        await FirestoreService.syncCollectionToRankings(
          listId,
          undefined,
          removedItemMetadata
        );
      }

      await refreshLists?.();
    },
    [requireLibraryItem, msgs.listNotFound, refreshLists]
  );

  /**
   * Adds a library item to a ranking's unranked items.
   */
  const addLibraryItemToRanking = useCallback(
    async (rankingId: string, itemId: string) => {
      const item = requireLibraryItem(itemId);
      await FirestoreService.addUnrankedItemToRanking(
        rankingId,
        extractListItemMetadata(item)
      );
      await refreshRankings?.();
    },
    [requireLibraryItem, refreshRankings]
  );

  /**
   * Removes a library item from a ranking.
   */
  const removeLibraryItemFromRanking = useCallback(
    async (rankingId: string, itemId: string) => {
      const item = requireLibraryItem(itemId);
      await FirestoreService.removeItemFromRanking(rankingId, {
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        seasonNumber: item.seasonNumber,
      });
      await refreshRankings?.();
    },
    [requireLibraryItem, refreshRankings]
  );

  /**
   * Adds resolved metadata to a target collection (duplicate-guarded,
   * ranking-synced). The caller resolves the source metadata.
   */
  const addIdentityToList = useCallback(
    async (listId: string, metadata: ListItemMetadata) => {
      // Fetch the latest target collection to ensure we have current state
      const targetList = await FirestoreService.getList(listId);
      if (!targetList) {
        throw new Error(msgs.listNotFound);
      }

      // Guard against adding a duplicate (tmdbId + seasonNumber for TV shows)
      const isAlreadyInList = targetList.items.some((listItem) =>
        listItemMatchesItem(listItem, metadata)
      );
      if (isAlreadyInList) {
        throw new Error(msgs.alreadyInList);
      }

      await FirestoreService.updateList(listId, {
        items: [...targetList.items, metadata],
      });

      // Sync to any rankings linked to the target collection
      await FirestoreService.syncCollectionToRankings(listId, metadata);

      await refreshLists?.();
    },
    [msgs.listNotFound, msgs.alreadyInList, refreshLists]
  );

  /**
   * Removes an identity from a target collection (ranking-synced).
   */
  const removeIdentityFromList = useCallback(
    async (listId: string, identity: ItemIdentity) => {
      // Fetch the latest target collection to ensure we have current state
      const targetList = await FirestoreService.getList(listId);
      if (!targetList) {
        throw new Error(msgs.listNotFound);
      }

      const remainingItems = targetList.items.filter(
        (listItem) => !listItemMatchesItem(listItem, identity)
      );
      const removedItemMetadata = targetList.items.find((listItem) =>
        listItemMatchesItem(listItem, identity)
      );

      await FirestoreService.updateList(listId, {
        items: remainingItems,
      });

      // Keep any rankings linked to the target collection in sync
      if (removedItemMetadata) {
        await FirestoreService.syncCollectionToRankings(
          listId,
          undefined,
          removedItemMetadata
        );
      }

      await refreshLists?.();
    },
    [msgs.listNotFound, refreshLists]
  );

  /**
   * Adds metadata to a ranking's unranked items.
   */
  const addIdentityToRanking = useCallback(
    async (rankingId: string, metadata: ListItemMetadata) => {
      await FirestoreService.addUnrankedItemToRanking(rankingId, metadata);
      await refreshRankings?.();
    },
    [refreshRankings]
  );

  /**
   * Removes an identity from a ranking.
   */
  const removeIdentityFromRanking = useCallback(
    async (rankingId: string, identity: ItemIdentity) => {
      await FirestoreService.removeItemFromRanking(rankingId, identity);
      await refreshRankings?.();
    },
    [refreshRankings]
  );

  /**
   * Enriches an identity from TMDB and creates it in the library. The caller
   * resolves the source metadata (used only as a not-found guard).
   */
  const addIdentityToLibrary = useCallback(
    async (identity: ItemIdentity, metadata: ListItemMetadata | undefined) => {
      if (!userData) {
        throw new Error(msgs.notAuthenticated);
      }
      if (!metadata) {
        throw new Error(msgs.itemNotFound);
      }

      // Enrich the item from TMDB to get full details
      const enrichedItem = await TmdbService.enrichItemFromId(
        identity.tmdbId,
        identity.mediaType
      );

      // Create the item in the library
      const itemData: Omit<
        Item,
        "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
      > = {
        ...enrichedItem,
        status: "to_watch",
        ...(identity.seasonNumber !== undefined && {
          seasonNumber: identity.seasonNumber,
        }),
      };

      await FirestoreService.createItem(userData.id, itemData);
      await refreshItems?.();
    },
    [userData, msgs.notAuthenticated, msgs.itemNotFound, refreshItems]
  );

  return {
    handleStatusChange,
    addLibraryItemToList,
    removeLibraryItemFromList,
    addLibraryItemToRanking,
    removeLibraryItemFromRanking,
    addIdentityToList,
    removeIdentityFromList,
    addIdentityToRanking,
    removeIdentityFromRanking,
    addIdentityToLibrary,
  };
}

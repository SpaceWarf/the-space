import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ROUTES } from "../../constants";
import { DataContext } from "../../contexts/DataContext";
import {
  AddItemToListModal,
  CreateListModal,
  DeleteListModal,
  ShareListModal,
} from "../../features/lists";
import {
  LibrarySections,
  useLibraryGroups,
  useLibraryItems,
} from "../../features/library";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { usePersistedState, useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import { SeerrService } from "../../services/seerr";
import { canDeleteSeerrMedia } from "../../utils/downloadStatus";
import type { Item, ItemStatus } from "../../state/item";
import type { List } from "../../state/list";
import type { User } from "../../state/user";
import {
  listItemMatchesItem,
  listItemMetadataToDisplayItem,
} from "../../state/list";
import type { Ranking } from "../../state/ranking";
import { ErrorHandler } from "../../utils/errorHandler";
import { SegmentedControl } from "../../components/segmented-control";
import { SortMenu } from "../../components/sort-menu";
import { Spinner } from "../../components/spinner/spinner";
import { SORT_MENU_OPTIONS } from "../../components/filters";
import { hasAnyActiveFilter } from "../../components/filters/activeFilters";
import { ViewControls, type GroupByMode } from "../../components/view-controls";
import { ListDetailFilters } from "./components/ListDetailFilters";
import { ListDetailHeader } from "./components/ListDetailHeader";
import { useListDetailFilters } from "./hooks/useListDetailFilters";
import { PageWrapper } from "../page-wrapper";
import "./list-detail.scss";

/**
 * ListDetail page component
 * Displays a single list with its items and filters
 */
export function ListDetail() {
  const { listId } = useParams<{ listId: string }>();
  const navigate = useNavigate();
  const {
    userData,
    lists: cachedLists,
    listsLoaded,
    rankings: cachedRankings,
    shareRequests,
    allUsers,
    refreshLists,
    refreshRankings,
    seerrMedia,
    seerrError,
    refreshMedia,
  } = useContext(DataContext);
  const { items, refreshItems } = useLibraryItems();
  const toast = useToast();
  /**
   * Find the cached list using useMemo to prevent unnecessary re-computations
   * Also checks for shared lists (where user is recipient)
   */
  const cachedList = useMemo(() => {
    if (!listId || !userData) {
      return null;
    }
    // First check owned lists
    const ownedList = cachedLists.find((l) => l.id === listId && l.userId === userData.id);
    if (ownedList) {
      return ownedList;
    }
    // Then check shared lists (lists where user is recipient)
    const sharedList = cachedLists.find((l) => l.id === listId);
    return sharedList || null;
  }, [listId, userData, cachedLists]);

  const [list, setList] = useState<List | null>(null);
  const [linkedRanking, setLinkedRanking] = useState<Ranking | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);
  const [groupBy, setGroupBy] = usePersistedState<GroupByMode>(
    "space.collection.groupBy",
    "status"
  );
  const [removeItemId, setRemoveItemId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [removeItemLockCount, setRemoveItemLockCount] = useState<number>(0);
  const [isRemoveItemAdminLocked, setIsRemoveItemAdminLocked] =
    useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [sharedUsers, setSharedUsers] = useState<User[]>([]);

  /**
   * Determines if the list is shared (user is recipient)
   */
  const isShared = useMemo(() => {
    if (!listId || !userData) {
      return false;
    }
    return shareRequests.some(
      (req) =>
        req.status === "accepted" &&
        req.listId === listId &&
        req.toUserId === userData.id &&
        !req.deleted
    );
  }, [listId, userData, shareRequests]);

  /**
   * Gets the user who shared the list
   */
  const sharedBy = useMemo(() => {
    if (!listId || !userData || !isShared) {
      return null;
    }
    const shareRequest = shareRequests.find(
      (req) =>
        req.status === "accepted" &&
        req.listId === listId &&
        req.toUserId === userData.id &&
        !req.deleted
    );
    if (!shareRequest) {
      return null;
    }
    return allUsers.find((u) => u.id === shareRequest.fromUserId) || null;
  }, [listId, userData, isShared, shareRequests, allUsers]);

  /**
   * Gets share count for owned lists
   * Counts both accepted and pending share requests
   */
  const shareCount = useMemo(() => {
    if (!listId || !userData || isShared) {
      return 0;
    }
    return shareRequests.filter(
      (req) =>
        (req.status === "accepted" || req.status === "pending") &&
        req.listId === listId &&
        req.fromUserId === userData.id &&
        !req.deleted
    ).length;
  }, [listId, userData, isShared, shareRequests]);

  /**
   * Determines if the list is owned by the current user
   */
  const isOwned = useMemo(() => {
    if (!list || !userData) {
      return false;
    }
    return !isShared && list.userId === userData.id;
  }, [list, userData, isShared]);

  /**
   * Updates list from cache when cached list is found
   * Data is always loaded when this component renders
   */
  useEffect(() => {
    if (!listId || !userData) {
      setList(null);
      return;
    }

    // Data is always loaded, so use cached list or set to null if not found
    if (cachedList) {
      setList(cachedList);
    } else {
      // List not found in cache
      setList(null);
    }
  }, [listId, userData, cachedList]);

  /**
   * Loads linked ranking for this collection from cache
   */
  useEffect(() => {
    if (!listId || !userData) {
      setLinkedRanking(null);
      return;
    }

    // Get from cache synchronously
    const cachedLinkedRanking = cachedRankings.find(
      (r) => r.listId === listId && r.userId === userData.id
    );
    if (cachedLinkedRanking) {
      setLinkedRanking(cachedLinkedRanking);
    } else {
      setLinkedRanking(null);
    }
  }, [listId, userData, cachedRankings]);

  /**
   * Creates a map of (tmdbId, seasonNumber) to library item for quick lookup
   * Used to merge library items with list metadata
   * For TV shows, uses composite key of tmdbId and seasonNumber
   * For movies, uses just tmdbId
   */
  const libraryItemsMap = useMemo(() => {
    const map = new Map<string, Item>();
    items.forEach((item) => {
      // Create a composite key: for TV shows include seasonNumber, for movies just tmdbId
      const key =
        item.mediaType === "tv" && item.seasonNumber !== undefined
          ? `${item.tmdbId}-${item.seasonNumber}`
          : `${item.tmdbId}`;
      map.set(key, item);
    });
    return map;
  }, [items]);

  /**
   * Converts list items metadata to displayable format
   * If an item exists in the user's library, uses the library item data instead of metadata
   */
  const listItems = useMemo(() => {
    if (!list) {
      return [];
    }
    return list.items.map((metadata) => {
      // Create lookup key matching the map key format
      const lookupKey =
        metadata.mediaType === "tv" && metadata.seasonNumber !== undefined
          ? `${metadata.tmdbId}-${metadata.seasonNumber}`
          : `${metadata.tmdbId}`;
      
      // Check if item exists in library
      const libraryItem = libraryItemsMap.get(lookupKey);
      if (libraryItem) {
        // Use library item data (full Item object)
        return libraryItem;
      }
      // Fall back to metadata-derived display item
      return listItemMetadataToDisplayItem(metadata);
    });
  }, [list, libraryItemsMap]);

  /**
   * Checks if the collection has any TV shows
   * Only show "Watching" section if there are TV shows in the collection
   */
  const hasTVShows = useMemo(() => {
    if (!list) {
      return false;
    }
    return list.items.some((metadata) => metadata.mediaType === "tv");
  }, [list]);

  /**
   * Use filter hook for all filter state and logic
   */
  const {
    searchQuery,
    setSearchQuery,
    sortOption,
    setSortOption,
    mediaTypeFilter,
    setMediaTypeFilter,
    lengthIntervals,
    setLengthIntervals,
    downloadStatusFilter,
    setDownloadStatusFilter,
    selectedDirector,
    setSelectedDirector,
    selectedProductionCompany,
    setSelectedProductionCompany,
    selectedProductionCountry,
    setSelectedProductionCountry,
    availableProductionCountries,
    ratingFilter,
    setRatingFilter,
    selectedGenres,
    setSelectedGenres,
    decade,
    setDecade,
    year,
    setYear,
    availableDirectors,
    availableProductionCompanies,
    availableGenres,
    filteredAndSortedItems,
  } = useListDetailFilters(listItems as Item[]);

  /**
   * Groups filtered and sorted items by status
   */
  const itemsByStatus = useLibraryGroups(filteredAndSortedItems);


  /**
   * Checks if any filter is active (not at default state), using the shared
   * definition of filter activity (see hasAnyActiveFilter).
   */
  const hasActiveFilters = hasAnyActiveFilter([
    searchQuery,
    mediaTypeFilter,
    lengthIntervals,
    downloadStatusFilter,
    selectedDirector,
    selectedProductionCompany,
    selectedProductionCountry,
    ratingFilter,
    selectedGenres,
    decade,
    year,
  ]);

  /**
   * Resets all filters to default state. Sort is intentionally excluded since
   * it is a standalone toolbar control rather than part of the filter panel.
   */
  const handleResetFilters = () => {
    setSearchQuery("");
    setMediaTypeFilter("all");
    setLengthIntervals([]);
    setDownloadStatusFilter("all");
    setSelectedDirector(null);
    setSelectedProductionCompany(null);
    setSelectedProductionCountry(null);
    setRatingFilter("all");
    setSelectedGenres([]);
    setDecade(null);
    setYear(null);
  };


  /**
   * Handles refreshing list data after item is added
   */
  const handleItemAdded = async () => {
    if (!listId) {
      return;
    }
    // Refresh library items first to ensure new items are available
    await refreshItems();
      // Refresh lists in DataContext - the cached list will be updated automatically
      await refreshLists();
  };

  /**
   * Handles opening the remove item confirmation modal.
   * Also fetches the delete-lock state so the modal can gate server file deletion.
   */
  const handleRemoveItemClick = async (itemId: string): Promise<void> => {
    setRemoveItemId(itemId);
    const item = listItems.find((i) => i.id === itemId);
    if (!item) {
      return;
    }
    try {
      const lock = await FirestoreService.getDeleteLock(item.tmdbId);
      setRemoveItemLockCount(lock?.count ?? 0);
      setIsRemoveItemAdminLocked(lock?.adminLocked ?? false);
    } catch (error) {
      ErrorHandler.handle(error, "Get Delete Lock");
      setRemoveItemLockCount(0);
      setIsRemoveItemAdminLocked(false);
    }
  };

  /**
   * Resets the remove-item modal state (target item and lock flags)
   */
  const handleRemoveItemClose = (): void => {
    setRemoveItemId(null);
    setRemoveItemLockCount(0);
    setIsRemoveItemAdminLocked(false);
  };

  /**
   * Gets the display item currently targeted for removal
   */
  const getRemoveItem = (): (typeof listItems)[number] | null => {
    if (!removeItemId) {
      return null;
    }
    return listItems.find((i) => i.id === removeItemId) ?? null;
  };

  /**
   * Gets the Seerr identifier for the item being removed, if any
   */
  const getRemoveItemSeerrId = (): number | null => {
    const item = getRemoveItem();
    if (!item) {
      return null;
    }
    const media = seerrMedia.find((media): boolean => media.tmdbId === item.tmdbId && media.mediaType === item.mediaType);
    return canDeleteSeerrMedia(media, seerrError) ? media?.id ?? null : null;
  };

  /**
   * Whether the item being removed has files on the server (Seerr)
   */
  const getRemoveItemHasFiles = (): boolean => {
    return getRemoveItemSeerrId() !== null;
  };

  /**
   * Deletes the item's files from the server (Seerr) without touching
   * the collection membership.
   */
  const deleteRemoveItemServerFiles = async (): Promise<void> => {
    const item = getRemoveItem();
    const seerrId = getRemoveItemSeerrId();
    if (!item || seerrId === null) {
      throw new Error("Refresh Seerr before deleting downloaded media.");
    }
    const result = await SeerrService.deleteMedia({ mediaType: item.mediaType, tmdbId: item.tmdbId, purpose: "collection" });
    if (result.error) { await refreshMedia(); throw new Error(result.error); }
    await refreshMedia();
    await refreshItems();
  };

  /**
   * Handles deleting the item's server files only (item stays in the collection)
   */
  const handleDeleteItemFiles = async (): Promise<void> => {
    if (!removeItemId) {
      return;
    }
    try {
      setIsRemoving(true);
      await deleteRemoveItemServerFiles();
      handleRemoveItemClose();
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Files");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsRemoving(false);
    }
  };

  /**
   * Handles removing the item from the collection and deleting its server files
   */
  const handleRemoveItemAndFiles = async (): Promise<void> => {
    try {
      setIsRemoving(true);
      await deleteRemoveItemServerFiles();
      try { await removeItemFromCollection(); }
      catch { throw new Error("Downloaded media was deleted, but collection removal failed. Retry collection removal."); }
      handleRemoveItemClose();
    } catch (error) {
      const errorMessage = ErrorHandler.handle(
        error,
        "Remove Item and Delete Files"
      );
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsRemoving(false);
    }
  };

  /**
   * Removes the currently targeted item from the collection and syncs any
   * linked rankings. Does not manage loading state or close the modal.
   */
  const removeItemFromCollection = async (): Promise<void> => {
    if (!list || !removeItemId) {
      return;
    }

    // Find the item to get its TMDB ID and seasonNumber
    const item = listItems.find((i) => i.id === removeItemId);
    if (!item) {
      return;
    }

    // Filter out the matching item (tmdbId; seasonNumber for TV shows)
    const filteredItems = list.items.filter(
      (listItem) => !listItemMatchesItem(listItem, item)
    );

    await FirestoreService.updateList(list.id, {
      items: filteredItems,
    });

    // Find the metadata for the item being removed to get seasonNumber
    const removedItemMetadata = list.items.find((listItem) =>
      listItemMatchesItem(listItem, item)
    );

    // Sync to linked rankings (only remove from unranked)
    // Pass the metadata so it can remove the specific season
    if (removedItemMetadata) {
      await FirestoreService.syncCollectionToRankings(
        list.id,
        undefined,
        removedItemMetadata
      );
    }

    // Refresh lists in DataContext - the cached list will be updated automatically
    await refreshLists();
  };

  /**
   * Handles removing an item from the collection only (keeps server files)
   */
  const handleRemoveItem = async (): Promise<void> => {
    if (!list || !removeItemId) {
      return;
    }

    try {
      setIsRemoving(true);
      await removeItemFromCollection();
      handleRemoveItemClose();
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Remove Item from List");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsRemoving(false);
    }
  };

  /**
   * Gets the title of the item being removed
   */
  const getRemoveItemTitle = (): string => {
    if (!removeItemId) {
      return "";
    }
    const item = listItems.find((i) => i.id === removeItemId);
    return item?.title ?? "Unknown";
  };

  /**
   * Handles status change for an item
   */
  const handleStatusChange = async (itemId: string, newStatus: ItemStatus) => {
    try {
      await FirestoreService.updateItem(itemId, { status: newStatus });
      // Refresh items would be handled by useLibraryItems hook
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Item Status Update");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles adding an item to the library from list metadata
   */
  const handleAddToLibrary = async (tmdbId: number, mediaType: "movie" | "tv", seasonNumber?: number) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Find the item metadata in the list
    const itemMetadata = list?.items.find(
      (item) =>
        item.tmdbId === tmdbId &&
        (mediaType === "movie" || item.seasonNumber === seasonNumber)
    );
    if (!itemMetadata) {
      throw new Error("Item not found in collection");
    }

    // Enrich the item from TMDB to get full details
    const { TmdbService } = await import("../../services/tmdb");
    const enrichedItem = await TmdbService.enrichItemFromId(tmdbId, mediaType);

    // Create the item in the library
    const itemData: Omit<
      Item,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    > = {
      ...enrichedItem,
      status: "to_watch",
      ...(seasonNumber !== undefined && { seasonNumber }),
    };

    await FirestoreService.createItem(userData.id, itemData);
    await refreshItems();
  };

  /**
   * Handles adding a collection item to another collection.
   * Sources the item metadata from the current collection rather than the
   * library so that metadata-only items can be copied across collections.
   */
  const handleAddToList = async (
    targetListId: string,
    itemId: string
  ): Promise<void> => {
    if (!userData) {
      throw new Error("User not authenticated");
    }
    if (!list) {
      throw new Error("Collection not found");
    }

    // Resolve the display item so we can identify the source metadata
    const item = listItems.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item not found in collection");
    }

    // Use the metadata already stored in this collection
    const itemMetadata = list.items.find((listItem) => {
      if (listItem.tmdbId !== item.tmdbId) {
        return false;
      }
      if (item.mediaType === "movie") {
        return true;
      }
      return listItem.seasonNumber === item.seasonNumber;
    });
    if (!itemMetadata) {
      throw new Error("Item metadata not found in collection");
    }

    // Fetch the latest target collection to ensure we have current state
    const targetList = await FirestoreService.getList(targetListId);
    if (!targetList) {
      throw new Error("Collection not found");
    }

    // Guard against adding a duplicate (tmdbId + seasonNumber for TV shows)
    const isAlreadyInList = targetList.items.some((listItem) => {
      if (listItem.tmdbId !== itemMetadata.tmdbId) {
        return false;
      }
      if (itemMetadata.mediaType === "movie") {
        return true;
      }
      const targetSeason = listItem.seasonNumber;
      const sourceSeason = itemMetadata.seasonNumber;
      if (targetSeason === undefined && sourceSeason === undefined) {
        return true;
      }
      if (targetSeason === undefined || sourceSeason === undefined) {
        return false;
      }
      return targetSeason === sourceSeason;
    });
    if (isAlreadyInList) {
      throw new Error("This item is already in the collection");
    }

    await FirestoreService.updateList(targetListId, {
      items: [...targetList.items, itemMetadata],
    });

    // Sync to any rankings linked to the target collection
    await FirestoreService.syncCollectionToRankings(targetListId, itemMetadata);

    // Refresh lists in DataContext so the target collection reflects the change
    await refreshLists();
  };

  /**
   * Handles removing a collection item from another collection (when it is
   * de-selected in the multi-select AddToListModal). Resolves the item's
   * identity from the current collection and removes the matching entry from
   * the target collection.
   */
  const handleRemoveFromList = async (
    targetListId: string,
    itemId: string
  ): Promise<void> => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Resolve the item's identity (tmdbId + seasonNumber) from the current collection
    const item = listItems.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item not found in collection");
    }

    // Fetch the latest target collection to ensure we have current state
    const targetList = await FirestoreService.getList(targetListId);
    if (!targetList) {
      throw new Error("Collection not found");
    }

    // Filter out the matching item (tmdbId; seasonNumber for TV shows)
    const remainingItems = targetList.items.filter(
      (listItem) => !listItemMatchesItem(listItem, item)
    );
    const removedItemMetadata = targetList.items.find((listItem) =>
      listItemMatchesItem(listItem, item)
    );

    await FirestoreService.updateList(targetListId, {
      items: remainingItems,
    });

    // Keep any rankings linked to the target collection in sync
    if (removedItemMetadata) {
      await FirestoreService.syncCollectionToRankings(
        targetListId,
        undefined,
        removedItemMetadata
      );
    }

    // Refresh lists in DataContext so cached collections reflect the change
    await refreshLists();
  };

  /**
   * Handles adding a collection item to one of the user's rankings. Mirrors
   * handleAddToList: the item lands in the ranking's unranked items, ready to
   * be ordered on the ranking detail page. Sources the item metadata from the
   * current collection so metadata-only items can be copied into rankings.
   */
  const handleAddToRanking = async (
    rankingId: string,
    itemId: string
  ): Promise<void> => {
    if (!userData) {
      throw new Error("User not authenticated");
    }
    if (!list) {
      throw new Error("Collection not found");
    }

    // Resolve the display item so we can identify the source metadata
    const item = listItems.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item not found in collection");
    }

    // Use the metadata already stored in this collection
    const itemMetadata = list.items.find((listItem) =>
      listItemMatchesItem(listItem, item)
    );
    if (!itemMetadata) {
      throw new Error("Item metadata not found in collection");
    }

    await FirestoreService.addUnrankedItemToRanking(rankingId, itemMetadata);
    await refreshRankings();
  };

  /**
   * Handles removing a collection item from one of the user's rankings (when it
   * is de-selected in the multi-select AddToRankingModal). Resolves the item's
   * identity from the current collection.
   */
  const handleRemoveFromRanking = async (
    rankingId: string,
    itemId: string
  ): Promise<void> => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Resolve the item's identity (tmdbId + seasonNumber) from the current collection
    const item = listItems.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item not found in collection");
    }

    await FirestoreService.removeItemFromRanking(rankingId, {
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      seasonNumber: item.seasonNumber,
    });
    await refreshRankings();
  };

  /**
   * Handles editing the list name
   */
  const handleEditList = async (name: string) => {
    if (!list) {
      return;
    }
    try {
      await FirestoreService.updateList(list.id, { name });
      // Refresh lists in DataContext - the cached list will be updated automatically
      await refreshLists();
      setIsEditModalOpen(false);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Edit List");
      toast(errorMessage, "error");
      throw error;
    }
  };

  /**
   * Handles opening delete modal - fetches share information
   */
  const handleDeleteClick = async () => {
    if (!list || !userData) {
      return;
    }
    try {
      // Fetch share requests for this list
      const shareRequests = await FirestoreService.getShareRequestsByListId(list.id);
      // Filter to only accepted/pending requests where current user is the sender
      const relevantRequests = shareRequests.filter(
        (req) => req.fromUserId === userData.id && (req.status === "accepted" || req.status === "pending")
      );
      // Get unique recipient user IDs
      const recipientIds = new Set(relevantRequests.map((req) => req.toUserId));
      // Get user objects
      const recipients = allUsers.filter((user) => recipientIds.has(user.id));
      setSharedUsers(recipients);
      setIsDeleteModalOpen(true);
    } catch (error) {
      ErrorHandler.handle(error, "Get Share Requests");
      // Still open modal even if fetching shares fails
      setSharedUsers([]);
      setIsDeleteModalOpen(true);
    }
  };

  /**
   * Handles deleting the list
   */
  const handleDeleteList = async () => {
    if (!list) {
      return;
    }
    try {
      setIsDeleting(true);
      await FirestoreService.deleteList(list.id);
      // Refresh lists in DataContext so ListCard components on other pages update
      await refreshLists();
      navigate(ROUTES.COLLECTIONS);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete List");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles sharing the list
   */
  const handleShare = () => {
    setIsShareModalOpen(true);
  };

  /**
   * Handles removing a shared list
   */
  const handleRemoveShared = async () => {
    if (!list || !userData) {
      return;
    }

    try {
      const shareRequest = shareRequests.find(
        (req) =>
          req.status === "accepted" &&
          req.listId === list.id &&
          req.toUserId === userData.id &&
          !req.deleted
      );

      if (shareRequest) {
        await FirestoreService.unshareCollection(
          list.id,
          undefined,
          shareRequest.fromUserId,
          userData.id
        );
        await refreshLists();
        toast("Collection removed from your collections", "success");
        navigate(ROUTES.COLLECTIONS);
      }
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Remove Shared List");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles share modal close
   */
  const handleShareClose = async () => {
    setIsShareModalOpen(false);
    await refreshLists();
  };

  if (!list) {
    // Show a spinner while collections are still loading, or while a matching
    // cached collection exists but has not yet been synced into local state.
    // Only fall through to "not found" once loading has completed.
    if (!listsLoaded || cachedList) {
      return (
        <PageWrapper>
          <div className="list-detail">
            <Spinner centered size="large" text="Loading collection..." />
          </div>
        </PageWrapper>
      );
    }
    return (
      <PageWrapper>
        <div className="list-detail">
          <div className="list-detail__not-found">
            <h2>List not found</h2>
            <p>The list you're looking for doesn't exist or you don't have access to it.</p>
          </div>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="list-detail">
        <ListDetailHeader
          list={list}
          onEdit={isOwned ? () => setIsEditModalOpen(true) : undefined}
          onAddItem={isOwned ? () => setIsAddModalOpen(true) : undefined}
          onDelete={isOwned ? handleDeleteClick : undefined}
          onShare={isOwned ? handleShare : undefined}
          onRemoveShared={isShared ? handleRemoveShared : undefined}
          isShared={isShared}
          sharedBy={sharedBy}
          shareCount={shareCount}
        />

        {linkedRanking && !isShared && (
          <div className="list-detail__cross-link">
            <SegmentedControl
              items={[
                {
                  id: "collection",
                  label: "Collection",
                  to: `/collections/${list.id}`,
                  icon: "fas fa-list",
                },
                {
                  id: "ranking",
                  label: "Ranking",
                  to: `/rankings/${linkedRanking.id}`,
                  icon: "fas fa-ranking-star",
                },
              ]}
              activeId="collection"
              ariaLabel="Collection and ranking views"
            />
          </div>
        )}

        <ListDetailFilters
          isExpanded={isFiltersExpanded}
          onToggle={() => setIsFiltersExpanded(!isFiltersExpanded)}
          hasActiveFilters={hasActiveFilters}
          onReset={handleResetFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          mediaTypeFilter={mediaTypeFilter}
          onMediaTypeChange={setMediaTypeFilter}
          lengthIntervals={lengthIntervals}
          onLengthIntervalsChange={setLengthIntervals}
          downloadStatusFilter={downloadStatusFilter}
          onDownloadStatusChange={setDownloadStatusFilter}
          availableDirectors={availableDirectors}
          selectedDirector={selectedDirector}
          onDirectorChange={setSelectedDirector}
          availableProductionCompanies={availableProductionCompanies}
          selectedProductionCompany={selectedProductionCompany}
          onProductionCompanyChange={setSelectedProductionCompany}
          availableProductionCountries={availableProductionCountries}
          selectedProductionCountry={selectedProductionCountry}
          onProductionCountryChange={setSelectedProductionCountry}
          ratingFilter={ratingFilter}
          onRatingChange={setRatingFilter}
          availableGenres={availableGenres}
          selectedGenres={selectedGenres}
          onGenresChange={setSelectedGenres}
          decade={decade}
          onDecadeChange={setDecade}
          year={year}
          onYearChange={setYear}
        />

        <div className="list-detail__view-controls">
          <SortMenu
            options={SORT_MENU_OPTIONS}
            value={sortOption}
            onChange={setSortOption}
          />
          <ViewControls groupBy={groupBy} onGroupByChange={setGroupBy} />
        </div>

        <LibrarySections
          key={`${groupBy}-${sortOption}`}
          itemsByStatus={itemsByStatus}
          sortedItems={filteredAndSortedItems}
          onStatusChange={handleStatusChange}
          onDelete={isOwned ? handleRemoveItemClick : undefined}
          lists={cachedLists}
          onAddToList={handleAddToList}
          onRemoveFromList={handleRemoveFromList}
          rankings={cachedRankings}
          onAddToRanking={handleAddToRanking}
          onRemoveFromRanking={handleRemoveFromRanking}
          onAddToLibrary={handleAddToLibrary}
          libraryItemsMap={libraryItemsMap}
          isOwned={isOwned}
          isShared={isShared}
          showWatchingSection={hasTVShows}
          groupBy={groupBy}
        />

        {isOwned && (
          <AddItemToListModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            list={list}
            onItemAdded={handleItemAdded}
          />
        )}

        {isOwned && list && (
          <ShareListModal
            isOpen={isShareModalOpen}
            onClose={handleShareClose}
            list={list}
            onShare={handleShareClose}
          />
        )}

        <DeleteListModal
          isOpen={isDeleteModalOpen}
          listName={list.name}
          onClose={() => setIsDeleteModalOpen(false)}
          onDelete={handleDeleteList}
          isDeleting={isDeleting}
          sharedWith={sharedUsers}
        />

        <CreateListModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onCreate={handleEditList}
          initialName={list.name}
          isEditing={true}
        />

        <DeleteConfirmModal
          isOpen={removeItemId !== null}
          title="Remove Item"
          itemTitle={getRemoveItemTitle()}
          hasDownloadedFiles={getRemoveItemHasFiles()}
          deleteLockCount={removeItemLockCount}
          isAdminLocked={isRemoveItemAdminLocked}
          itemTmdbId={getRemoveItem()?.tmdbId}
          userItems={items}
          itemMediaType={getRemoveItem()?.mediaType}
          libraryOptionTitle="Remove from Collection"
          libraryOptionDescription="Remove from this collection but keep files on the server"
          bothOptionTitle="Remove & Delete Files"
          bothOptionDescription="Remove from collection and delete files from the server"
          onClose={handleRemoveItemClose}
          onDeleteFiles={handleDeleteItemFiles}
          onDeleteFromLibrary={handleRemoveItem}
          onDeleteBoth={handleRemoveItemAndFiles}
          isDeleting={isRemoving}
        />
      </div>
    </PageWrapper>
  );
}


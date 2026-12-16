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
  useLibraryFilters,
  useLibraryGroups,
  useLibraryItems,
} from "../../features/library";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { EmptyState } from "../../components/empty-state";
import { Button } from "../../components/button";
import {
  ExportCsvModal,
  ITEM_EXPORT_COLUMNS,
  buildExportFilename,
} from "../../components/export-csv";
import {
  useEntityCrud,
  useItemMembership,
  useLibraryFilterState,
  useSharedEntities,
  useToast,
} from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import { SeerrService } from "../../services/seerr";
import { canDeleteSeerrMedia } from "../../utils/downloadStatus";
import type { Item } from "../../state/item";
import type { List } from "../../state/list";
import type { User } from "../../state/user";
import {
  filterOutListItemMetadata,
  findListItemMetadata,
  itemIdentityKey,
  listItemMetadataToDisplayItem,
  type ItemIdentity,
} from "../../state/list";
import type { Ranking } from "../../state/ranking";
import { ErrorHandler } from "../../utils/errorHandler";
import { SegmentedControl } from "../../components/segmented-control";
import { SortMenu } from "../../components/sort-menu";
import { Spinner } from "../../components/spinner/spinner";
import { SORT_MENU_OPTIONS } from "../../components/filters";
import { ViewControls } from "../../components/view-controls";
import { ListDetailFilters } from "./components/ListDetailFilters";
import { ListDetailHeader } from "./components/ListDetailHeader";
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
   * Shared item-membership handlers: identity matching (tmdbId + seasonNumber),
   * Firestore writes, refreshes, and error toasts. The message overrides keep
   * this page's user-visible wording exactly.
   */
  const membership = useItemMembership({
    items,
    userData,
    refreshItems,
    refreshLists,
    refreshRankings,
    messages: {
      listNotFound: "Collection not found",
      itemNotFound: "Item not found in collection",
    },
  });

  /**
   * Shared collection CRUD handlers (rename/remove/remove-shared) with the
   * standardized ErrorHandler + toast error handling.
   */
  const crud = useEntityCrud({
    kind: "list",
    userData,
    allUsers,
    refreshEntities: refreshLists,
  });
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
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [removeItemId, setRemoveItemId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [removeItemLockCount, setRemoveItemLockCount] = useState<number>(0);
  const [isRemoveItemAdminLocked, setIsRemoveItemAdminLocked] =
    useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [sharedUsers, setSharedUsers] = useState<User[]>([]);

  /**
   * Share metadata from the shared hook: accepted incoming shares (sharedMap)
   * and outgoing share counts (shareCountMap).
   */
  const { sharedMap, shareCountMap } = useSharedEntities("list");

  /**
   * Determines if the list is shared (user is recipient)
   */
  const isShared = useMemo(() => {
    if (!listId || !userData) {
      return false;
    }
    return sharedMap.has(listId);
  }, [listId, userData, sharedMap]);

  /**
   * Gets the user who shared the list
   */
  const sharedBy = useMemo(() => {
    if (!listId || !isShared) {
      return null;
    }
    const info = sharedMap.get(listId);
    if (!info) {
      return null;
    }
    return allUsers.find((u) => u.id === info.sharedBy) || null;
  }, [listId, isShared, sharedMap, allUsers]);

  /**
   * Gets share count for owned lists
   * Counts both accepted and pending share requests
   */
  const shareCount = useMemo(() => {
    if (!listId || !userData || isShared) {
      return 0;
    }
    return shareCountMap.get(listId) ?? 0;
  }, [listId, userData, isShared, shareCountMap]);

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
   * Creates a map of item identity (tmdbId; tmdbId + seasonNumber for TV
   * shows) to library item for quick lookup, used to merge library items with
   * list metadata. The key format comes from the shared itemIdentityKey helper.
   */
  const libraryItemsMap = useMemo(() => {
    const map = new Map<string, Item>();
    items.forEach((item) => {
      map.set(itemIdentityKey(item), item);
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
      // Check if item exists in library (shared identity key)
      const libraryItem = libraryItemsMap.get(itemIdentityKey(metadata));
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
   * One typed filter model — the same model the Library page uses: URL-synced,
   * localStorage-persisted, and shaped exactly like the saved-filter snapshots.
   */
  const {
    filters,
    patch,
    resetFilters,
    availableDirectors,
    availableProductionCompanies,
    availableProductionCountries,
    availableGenres,
    hasActiveFilters,
  } = useLibraryFilterState({
    items: listItems as Item[],
    defaultSort: "title_asc",
    sortStorageKey: "space.collection.sort",
    groupByStorageKey: "space.collection.groupBy",
    defaultGroupBy: "status",
  });

  /**
   * Groups filtered and sorted items by status
   */
  const filteredAndSortedItems = useLibraryFilters(listItems as Item[], filters);
  const itemsByStatus = useLibraryGroups(filteredAndSortedItems);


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
    const result = await SeerrService.deleteMedia({ mediaType: item.mediaType, tmdbId: item.tmdbId, purpose: "collection", seasons: item.mediaType === "tv" && item.seasonNumber !== undefined ? [item.seasonNumber] : undefined });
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

    // Find the item to get its identity (tmdbId + seasonNumber for TV shows)
    const item = listItems.find((i) => i.id === removeItemId);
    if (!item) {
      return;
    }
    const identity: ItemIdentity = {
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      seasonNumber: item.seasonNumber,
    };

    // Filter out the matching item via the shared identity helpers
    const filteredItems = filterOutListItemMetadata(list.items, identity);

    await FirestoreService.updateList(list.id, {
      items: filteredItems,
    });

    // Find the metadata for the item being removed to sync rankings
    const removedItemMetadata = findListItemMetadata(list.items, identity);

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
   * Handles adding a collection item to another collection.
   * Sources the item metadata from the current collection rather than the
   * library so that metadata-only items can be copied across collections.
   * Identity matching and the Firestore write live in the shared hook.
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

    // Use the metadata already stored in this collection (shared identity match)
    const itemMetadata = findListItemMetadata(list.items, item);
    if (!itemMetadata) {
      throw new Error("Item metadata not found in collection");
    }

    await membership.addIdentityToList(targetListId, itemMetadata);
  };

  /**
   * Handles removing a collection item from another collection (when it is
   * de-selected in the multi-select AddToListModal). Resolves the item's
   * identity from the current collection and removes the matching entry from
   * the target collection via the shared hook.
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

    await membership.removeIdentityFromList(targetListId, {
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      seasonNumber: item.seasonNumber,
    });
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

    // Use the metadata already stored in this collection (shared identity match)
    const itemMetadata = findListItemMetadata(list.items, item);
    if (!itemMetadata) {
      throw new Error("Item metadata not found in collection");
    }

    await membership.addIdentityToRanking(rankingId, itemMetadata);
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

    await membership.removeIdentityFromRanking(rankingId, {
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      seasonNumber: item.seasonNumber,
    });
  };

  /**
   * Handles adding an item to the library from a collection item. Identity
   * resolution + TMDB enrichment + library write live in the shared hook.
   */
  const handleAddToLibrary = async (
    tmdbId: number,
    mediaType: "movie" | "tv",
    seasonNumber?: number
  ): Promise<void> => {
    const identity: ItemIdentity = { tmdbId, mediaType, seasonNumber };
    await membership.addIdentityToLibrary(
      identity,
      findListItemMetadata(list?.items ?? [], identity)
    );
  };

  /**
   * Handles editing the list name and optional description (rename lives in
   * the shared CRUD hook, which rethrows so the modal stays open on failure)
   */
  const handleEditList = async (
    name: string,
    description?: string
  ): Promise<void> => {
    if (!list) {
      return;
    }
    await crud.rename(list.id, name, description);
    setIsEditModalOpen(false);
  };

  /**
   * Handles opening delete modal - fetches share information
   */
  const handleDeleteClick = async (): Promise<void> => {
    if (!list || !userData) {
      return;
    }
    // getSharedWith resolves recipients (falling back to [] on failure so
    // the modal can still open)
    const recipients = await crud.getSharedWith(list.id);
    setSharedUsers(recipients);
    setIsDeleteModalOpen(true);
  };

  /**
   * Handles deleting the list
   */
  const handleDeleteList = async (): Promise<void> => {
    if (!list) {
      return;
    }
    try {
      setIsDeleting(true);
      await crud.remove(list.id);
      navigate(ROUTES.COLLECTIONS);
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
   * Handles removing a shared list. The shared CRUD hook removes the accepted
   * share request and toasts; this page navigates only on success.
   */
  const handleRemoveShared = async (): Promise<void> => {
    if (!list || !userData) {
      return;
    }
    const removed = await crud.removeShared(list.id);
    if (removed) {
      navigate(ROUTES.COLLECTIONS);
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
            <Button to={ROUTES.COLLECTIONS} variant="secondary">
              <i className="fas fa-arrow-left" aria-hidden="true" />
              <span>Back to Collections</span>
            </Button>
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
          onExport={() => setIsExportOpen(true)}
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
          hasActiveFilters={hasActiveFilters}
          onReset={resetFilters}
          filters={filters}
          onPatch={patch}
          availableDirectors={availableDirectors}
          availableProductionCompanies={availableProductionCompanies}
          availableProductionCountries={availableProductionCountries}
          availableGenres={availableGenres}
        />

        <div className="list-detail__view-controls">
          <SortMenu
            options={SORT_MENU_OPTIONS}
            value={filters.sort}
            onChange={(sort) => patch({ sort })}
          />
          <ViewControls
            groupBy={filters.groupBy}
            onGroupByChange={(groupBy) => patch({ groupBy })}
          />
        </div>

        {filteredAndSortedItems.length === 0 && hasActiveFilters ? (
          <EmptyState
            icon="fa-filter"
            title="No items match your filters"
            description="None of the items in this collection match the current filters."
            action={
              <button onClick={resetFilters}>
                <i className="fas fa-times" /> Clear all filters
              </button>
            }
          />
        ) : (
          <LibrarySections
            key={`${filters.groupBy}-${filters.sort}`}
            itemsByStatus={itemsByStatus}
            sortedItems={filteredAndSortedItems}
            onStatusChange={membership.handleStatusChange}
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
            groupBy={filters.groupBy}
          />
        )}

        {isOwned && (
          <AddItemToListModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            list={list}
            onItemAdded={handleItemAdded}
          />
        )}

        {/* CSV export (024): rows are exactly the filtered + sorted view
            above, so active filters decide what lands in the file. Available
            on shared collections too (read-only export). */}
        <ExportCsvModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          title="Export Collection"
          columns={ITEM_EXPORT_COLUMNS}
          rows={filteredAndSortedItems}
          filename={buildExportFilename("collection", list.name)}
          storageKey="space.export.columns.collection"
        />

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
          initialDescription={list.description ?? ""}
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
          itemSeasonNumber={getRemoveItem()?.seasonNumber}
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


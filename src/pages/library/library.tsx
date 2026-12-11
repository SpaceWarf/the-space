import { useContext, useMemo, useState } from "react";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { EmptyState } from "../../components/empty-state";
import { SortMenu } from "../../components/sort-menu";
import { SORT_MENU_OPTIONS } from "../../components/filters";
import { ViewControls } from "../../components/view-controls";
import { DataContext } from "../../contexts/DataContext";
import {
  AddItemModal,
  LibraryHeader,
  LibrarySections,
  SavedFiltersBar,
  SaveFiltersButton,
  useLibraryFilters,
  useLibraryGroups,
  useLibraryItems,
  useSavedFilters,
} from "../../features/library";
import { useLists } from "../../features/lists";
import { useRankings } from "../../features/rankings";
import { useDeleteItem, useToast } from "../../hooks";
import { ITEM_STATUS } from "../../constants";
import { FirestoreService } from "../../services/firestore";
import type { Item, ItemStatus } from "../../state/item";
import type { TmdbEnrichedItem } from "../../state/tmdb";
import { extractListItemMetadata, listItemMatchesItem } from "../../state/list";
import { ErrorHandler } from "../../utils/errorHandler";
import { LibraryFilters } from "./components/LibraryFilters";
import { useLibraryFilterState } from "./hooks/useLibraryFilterState";
import "./library.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Library page component
 * Displays user's library with filtering, sorting, and item management
 */
export function Library() {
  const {
    userData,
    seerrMedia,
    seerrError,
    refreshMedia,
  } = useContext(DataContext);
  const { items, refreshItems } = useLibraryItems();
  const { lists, refreshLists } = useLists();
  const { rankings, refreshRankings } = useRankings();
  const { savedFilters } = useSavedFilters();
  const toast = useToast();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const {
    deleteItemId,
    deleteLockCount,
    isAdminLocked,
    isDeleting,
    getDeleteItem,
    getDeleteItemTitle,
    getDeleteItemHasFiles,
    handleDeleteClick,
    handleDeleteFiles,
    handleDeleteFromLibrary,
    handleDeleteBoth,
    handleClose: handleDeleteClose,
  } = useDeleteItem({
    items,
    seerrMedia,
    seerrError,
    refreshItems,
    refreshMedia,
    toast,
    titleFallback: "this item",
  });

  // Use filter state hook
  const {
    searchQuery,
    setSearchQuery,
    sortOption,
    setSortOption,
    groupBy,
    setGroupBy,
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
    watchedFilter,
    setWatchedFilter,
    availableDirectors,
    availableProductionCompanies,
    availableGenres,
    hasActiveFilters,
    handleResetFilters,
    currentFilterSnapshot,
    applyFilterSnapshot,
    statusFilterFromUrl,
  } = useLibraryFilterState({ items });

  // Filter and sort items
  const filteredAndSortedItems = useLibraryFilters(
    items,
    searchQuery,
    sortOption,
    mediaTypeFilter,
    lengthIntervals,
    downloadStatusFilter,
    selectedDirector,
    selectedProductionCompany,
    selectedProductionCountry,
    ratingFilter,
    selectedGenres,
    decade,
    year
  );

  // Watched-date filter (seeded from the stats tab's chart click-through):
  // narrows to items whose watchedAt falls inside the range. Applied after
  // the main filter hook so sort order is preserved.
  const watchedFilteredItems = useMemo(() => {
    if (!watchedFilter) {
      return filteredAndSortedItems;
    }
    const { start, end } = watchedFilter;
    const startMs = start.getTime();
    const endMs = end.getTime();
    return filteredAndSortedItems.filter((item) => {
      if (!item.watchedAt) {
        return false;
      }
      const watchedMs = item.watchedAt.getTime();
      return watchedMs >= startMs && watchedMs <= endMs;
    });
  }, [filteredAndSortedItems, watchedFilter]);

  /**
   * Human label for the active watched-date filter banner
   */
  const watchedFilterLabel = useMemo(() => {
    if (!watchedFilter) {
      return "";
    }
    const { start, end } = watchedFilter;
    const sameDay =
      start.getFullYear() === end.getFullYear() &&
      start.getMonth() === end.getMonth() &&
      start.getDate() === end.getDate();
    return sameDay
      ? `on ${start.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : `in ${start.toLocaleDateString("en-US", { month: "long", year: "numeric" })}`;
  }, [watchedFilter]);

  // Group items by status
  const itemsByStatus = useLibraryGroups(watchedFilteredItems);

  // Genre id -> name lookup so saved-filter tooltips can show readable genres
  const genreNamesById = useMemo(
    () => new Map(availableGenres.map((genre) => [genre.id, genre.name])),
    [availableGenres]
  );

  /**
   * Handles adding a new item
   */
  const handleAddItem = async (
    enrichedItem: TmdbEnrichedItem,
    seasonNumber?: number
  ) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Create item data
    // Only include seasonNumber if it's defined (for TV shows)
    const itemData: Omit<
      Item,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    > = {
      ...enrichedItem,
      status: ITEM_STATUS.TO_WATCH,
      ...(seasonNumber !== undefined && { seasonNumber }),
    };

    await FirestoreService.createItem(userData.id, itemData);
    await refreshItems();
  };

  /**
   * Handles status change for an item
   */
  const handleStatusChange = async (itemId: string, newStatus: ItemStatus) => {
    try {
      await FirestoreService.updateItem(itemId, { status: newStatus });
      await refreshItems();
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Item Status Update");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles saving the current filter panel state as a named preset.
   * Throws on failure so the save modal can surface the error.
   */
  const handleSaveSavedFilter = async (name: string) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }
    await FirestoreService.createSavedFilter(
      userData.id,
      name,
      currentFilterSnapshot
    );
  };

  /**
   * Handles deleting a saved filter preset
   */
  const handleDeleteSavedFilter = async (savedFilterId: string) => {
    try {
      await FirestoreService.deleteSavedFilter(savedFilterId);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Saved Filter");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles adding item to a list
   */
  const handleAddToList = async (listId: string, itemId: string) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Find the item in library by ID to get metadata (including seasonNumber)
    const item = items.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item not found in library");
    }

    // Fetch the latest list from Firestore to ensure we have current state
    const currentList = await FirestoreService.getList(listId);
    if (!currentList) {
      throw new Error("List not found");
    }

    // Check if this exact item (tmdbId + seasonNumber) is already in the list
    const isAlreadyInList = currentList.items.some((listItem) => {
      // Must match tmdbId first
      if (listItem.tmdbId !== item.tmdbId) {
        return false;
      }
      
      // For movies, tmdbId match is sufficient
      if (item.mediaType === "movie") {
        return true;
      }
      
      // For TV shows, must also match seasonNumber
      // Both must have the same seasonNumber value (including both being undefined)
      // If one has seasonNumber and the other doesn't, they're different items
      const listItemSeason = listItem.seasonNumber;
      const itemSeason = item.seasonNumber;
      
      // If both are undefined, they match (whole show)
      if (listItemSeason === undefined && itemSeason === undefined) {
        return true;
      }
      
      // If one is undefined and the other isn't, they don't match
      if (listItemSeason === undefined || itemSeason === undefined) {
        return false;
      }
      
      // Both have seasonNumber, compare them
      return listItemSeason === itemSeason;
    });

    if (isAlreadyInList) {
      throw new Error("This item is already in the collection");
    }

    // Extract metadata and add item to list
    const itemMetadata = extractListItemMetadata(item);
    
    // Double-check for duplicates before adding (safety net)
    const finalIsDuplicate = currentList.items.some((listItem) => {
      if (listItem.tmdbId !== itemMetadata.tmdbId) {
        return false;
      }
      if (itemMetadata.mediaType === "movie") {
        return true;
      }
      const listItemSeason = listItem.seasonNumber;
      const metadataSeason = itemMetadata.seasonNumber;
      if (listItemSeason === undefined && metadataSeason === undefined) {
        return true;
      }
      if (listItemSeason === undefined || metadataSeason === undefined) {
        return false;
      }
      return listItemSeason === metadataSeason;
    });
    
    if (finalIsDuplicate) {
      throw new Error("This item is already in the collection");
    }
    
    await FirestoreService.updateList(listId, {
      items: [...currentList.items, itemMetadata],
    });

    // Sync to linked rankings
    await FirestoreService.syncCollectionToRankings(listId, itemMetadata);

    // Refresh lists
    await refreshLists();
  };

  /**
   * Handles removing an item from a list (when it is de-selected in the
   * multi-select AddToListModal)
   */
  const handleRemoveFromList = async (listId: string, itemId: string) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Find the item in library by ID to get its identity (tmdbId + seasonNumber)
    const item = items.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item not found in library");
    }

    // Fetch the latest list from Firestore to ensure we have current state
    const currentList = await FirestoreService.getList(listId);
    if (!currentList) {
      throw new Error("List not found");
    }

    // Filter out the matching item (tmdbId; seasonNumber for TV shows)
    const remainingItems = currentList.items.filter(
      (listItem) => !listItemMatchesItem(listItem, item)
    );
    const removedItemMetadata = currentList.items.find((listItem) =>
      listItemMatchesItem(listItem, item)
    );

    await FirestoreService.updateList(listId, {
      items: remainingItems,
    });

    // Sync removal to linked rankings
    if (removedItemMetadata) {
      await FirestoreService.syncCollectionToRankings(
        listId,
        undefined,
        removedItemMetadata
      );
    }

    // Refresh lists
    await refreshLists();
  };

  /**
   * Handles adding a library item to a ranking. Mirrors handleAddToList: the
   * item lands in the ranking's unranked items, ready to be ordered on the
   * ranking detail page.
   */
  const handleAddToRanking = async (rankingId: string, itemId: string) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Find the item in library by ID to get metadata (including seasonNumber)
    const item = items.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item not found in library");
    }

    await FirestoreService.addUnrankedItemToRanking(
      rankingId,
      extractListItemMetadata(item)
    );
    await refreshRankings();
  };

  /**
   * Handles removing a library item from a ranking (when it is de-selected in
   * the multi-select AddToRankingModal)
   */
  const handleRemoveFromRanking = async (rankingId: string, itemId: string) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Find the item in library by ID to get its identity (tmdbId + seasonNumber)
    const item = items.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item not found in library");
    }

    await FirestoreService.removeItemFromRanking(rankingId, {
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      seasonNumber: item.seasonNumber,
    });
    await refreshRankings();
  };

  return (
    <PageWrapper>
      <div className="library">
        <LibraryHeader onAddItem={() => setIsAddModalOpen(true)} />

        <LibraryFilters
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
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
        />

        {watchedFilter && (
          <div className="library__watched-banner" role="status">
            <i className="fas fa-calendar-check" aria-hidden="true" />
            <span>
              Filtered to items watched {watchedFilterLabel}
            </span>
            <button
              type="button"
              className="library__watched-banner-clear"
              onClick={() => setWatchedFilter(null)}
            >
              Clear
            </button>
          </div>
        )}

        <div className="library__view-controls">
          <div className="library__saved-filters-group">
            <SaveFiltersButton onSave={handleSaveSavedFilter} />
            <SavedFiltersBar
              savedFilters={savedFilters}
              genreNamesById={genreNamesById}
              onApply={applyFilterSnapshot}
              onDelete={handleDeleteSavedFilter}
            />
          </div>
          <SortMenu
            options={SORT_MENU_OPTIONS}
            value={sortOption}
            onChange={setSortOption}
          />
          <ViewControls groupBy={groupBy} onGroupByChange={setGroupBy} />
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon="fa-film"
            title="Your library is empty"
            description="Discover movies and TV shows to add to your collection."
            action={
              <a href="/discover" className="btn-primary">
                <i className="fas fa-compass" /> Discover
              </a>
            }
            secondaryAction={
              <button onClick={() => setIsAddModalOpen(true)}>
                <i className="fas fa-plus" /> Add manually
              </button>
            }
          />
        ) : (
          <LibrarySections
            key={`${groupBy}-${sortOption}`}
            itemsByStatus={itemsByStatus}
            sortedItems={watchedFilteredItems}
            onStatusChange={handleStatusChange}
            onDelete={handleDeleteClick}
            lists={lists}
            onAddToList={handleAddToList}
            onRemoveFromList={handleRemoveFromList}
            rankings={rankings}
            onAddToRanking={handleAddToRanking}
            onRemoveFromRanking={handleRemoveFromRanking}
            expandedStatus={statusFilterFromUrl}
            groupBy={groupBy}
          />
        )}

        <AddItemModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onAddItem={handleAddItem}
          existingItems={items}
        />

        <DeleteConfirmModal
          isOpen={deleteItemId !== null}
          itemTitle={getDeleteItemTitle()}
          hasDownloadedFiles={getDeleteItemHasFiles()}
          deleteLockCount={deleteLockCount}
          isAdminLocked={isAdminLocked}
          itemStatus={getDeleteItem()?.status}
          itemTmdbId={getDeleteItem()?.tmdbId}
          userItems={items}
          itemMediaType={getDeleteItem()?.mediaType}
          onClose={handleDeleteClose}
          onDeleteFiles={handleDeleteFiles}
          onDeleteFromLibrary={handleDeleteFromLibrary}
          onDeleteBoth={handleDeleteBoth}
          isDeleting={isDeleting}
        />
      </div>
    </PageWrapper>
  );
}

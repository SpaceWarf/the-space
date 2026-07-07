import { useContext, useState } from "react";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { SortMenu } from "../../components/sort-menu";
import { SORT_MENU_OPTIONS } from "../../components/filters";
import { ViewControls, type GroupByMode } from "../../components/view-controls";
import { DataContext } from "../../contexts/DataContext";
import {
  AddItemModal,
  LibraryHeader,
  LibrarySections,
  useLibraryFilters,
  useLibraryGroups,
  useLibraryItems,
} from "../../features/library";
import { useLists } from "../../features/lists";
import { usePersistedState, useToast } from "../../hooks";
import { ITEM_STATUS } from "../../constants";
import { FirestoreService } from "../../services/firestore";
import { RadarrService } from "../../services/radarr";
import { SonarrService } from "../../services/sonarr";
import type { Item, ItemStatus } from "../../state/item";
import type { TmdbEnrichedItem } from "../../state/tmdb";
import { extractListItemMetadata } from "../../state/list";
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
    radarrMovies,
    sonarrSeries,
    refreshRadarrSonarr,
  } = useContext(DataContext);
  const { items, refreshItems } = useLibraryItems();
  const { lists, refreshLists } = useLists();
  const toast = useToast();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [deleteLockCount, setDeleteLockCount] = useState<number>(0);
  const [isAdminLocked, setIsAdminLocked] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [groupBy, setGroupBy] = usePersistedState<GroupByMode>(
    "space.library.groupBy",
    "status"
  );


  // Use filter state hook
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
    yearIntervals,
    setYearIntervals,
    availableDirectors,
    availableProductionCompanies,
    availableGenres,
    hasActiveFilters,
    handleResetFilters,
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
    yearIntervals
  );

  // Group items by status
  const itemsByStatus = useLibraryGroups(filteredAndSortedItems);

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
   * Handles delete button click - opens confirmation modal
   */
  const handleDeleteClick = async (itemId: string) => {
    setDeleteItemId(itemId);
    // Fetch delete lock count
    const item = items.find((i) => i.id === itemId);
    if (item) {
      try {
        const lock = await FirestoreService.getDeleteLock(item.tmdbId);
        setDeleteLockCount(lock?.count ?? 0);
        setIsAdminLocked(lock?.adminLocked ?? false);
      } catch (error) {
        ErrorHandler.handle(error, "Get Delete Lock");
        setDeleteLockCount(0);
        setIsAdminLocked(false);
      }
    }
  };

  /**
   * Gets the item being deleted
   */
  const getDeleteItem = () => {
    if (!deleteItemId) {
      return null;
    }
    return items.find((item) => item.id === deleteItemId) ?? null;
  };

  /**
   * Gets the Radarr/Sonarr ID for the item being deleted
   */
  const getDeleteItemDownloaderId = (): number | null => {
    const item = getDeleteItem();
    if (!item) {
      return null;
    }
    if (item.mediaType === "movie") {
      const radarrMovie = radarrMovies.find(
        (movie) => movie.tmdbId === item.tmdbId
      );
      return radarrMovie?.id ?? null;
    } else {
      const sonarrSeriesItem = sonarrSeries.find(
        (series) => series.tmdbId === item.tmdbId
      );
      return sonarrSeriesItem?.id ?? null;
    }
  };

  /**
   * Checks if the item being deleted is in the downloader (Radarr/Sonarr)
   * Returns true if the item is in the downloader, even if it's still downloading
   */
  const getDeleteItemHasFiles = (): boolean => {
    const item = getDeleteItem();
    if (!item) {
      return false;
    }
    // Check if item is in Radarr/Sonarr (has a downloaderId)
    // This allows deletion even when item is currently downloading
    const downloaderId = getDeleteItemDownloaderId();
    return downloaderId !== null;
  };

  /**
   * Handles deleting files only
   */
  const handleDeleteFiles = async () => {
    if (!deleteItemId) {
      return;
    }

    const item = getDeleteItem();
    const downloaderId = getDeleteItemDownloaderId();
    if (!item || !downloaderId) {
      return;
    }

    try {
      setIsDeleting(true);
      if (item.mediaType === "movie") {
        await RadarrService.deleteMovie(downloaderId, true);
      } else {
        await SonarrService.deleteSeries(downloaderId, true);
      }
      // Delete import requests since user no longer wants to import this item
      await FirestoreService.deleteImportRequestsByItem(item.tmdbId, item.mediaType);
      await refreshRadarrSonarr();
      await refreshItems();
      setDeleteItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Files");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles deleting from library only
   */
  const handleDeleteFromLibrary = async () => {
    if (!deleteItemId) {
      return;
    }

    try {
      setIsDeleting(true);
      await FirestoreService.deleteItem(deleteItemId);
      await refreshItems();
      setDeleteItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Item");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles deleting both files and library item
   */
  const handleDeleteBoth = async () => {
    if (!deleteItemId) {
      return;
    }

    const item = getDeleteItem();
    const downloaderId = getDeleteItemDownloaderId();

    try {
      setIsDeleting(true);
      // Delete files first if they exist
      if (item && downloaderId) {
        if (item.mediaType === "movie") {
          await RadarrService.deleteMovie(downloaderId, true);
        } else {
          await SonarrService.deleteSeries(downloaderId, true);
        }
        await refreshRadarrSonarr();
      }
      // Then delete from library
      await FirestoreService.deleteItem(deleteItemId);
      await refreshItems();
      setDeleteItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Item and Files");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Gets the title of the item being deleted
   */
  const getDeleteItemTitle = (): string => {
    const item = getDeleteItem();
    return item?.title || "this item";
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
          yearIntervals={yearIntervals}
          onYearIntervalsChange={setYearIntervals}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
        />

        <div className="library__view-controls">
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
          onDelete={handleDeleteClick}
          lists={lists}
          onAddToList={handleAddToList}
          expandedStatus={statusFilterFromUrl}
          groupBy={groupBy}
        />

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
          onClose={() => {
            setDeleteItemId(null);
            setDeleteLockCount(0);
            setIsAdminLocked(false);
          }}
          onDeleteFiles={handleDeleteFiles}
          onDeleteFromLibrary={handleDeleteFromLibrary}
          onDeleteBoth={handleDeleteBoth}
          isDeleting={isDeleting}
        />
      </div>
    </PageWrapper>
  );
}

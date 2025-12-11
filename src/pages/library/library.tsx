import { useContext, useState } from "react";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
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
import { useToast } from "../../hooks";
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
  const [isDeleting, setIsDeleting] = useState(false);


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
  const handleAddToList = async (listId: string, tmdbId: number) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    const list = lists.find((l) => l.id === listId);
    if (!list) {
      throw new Error("List not found");
    }

    // Find the item in library to get metadata
    const item = items.find((i) => i.tmdbId === tmdbId);
    if (!item) {
      throw new Error("Item not found in library");
    }

    // Extract metadata and add item to list
    const itemMetadata = extractListItemMetadata(item);
    await FirestoreService.updateList(listId, {
      items: [...list.items, itemMetadata],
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
      } catch (error) {
        ErrorHandler.handle(error, "Get Delete Lock");
        setDeleteLockCount(0);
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
          sortOption={sortOption}
          onSortChange={setSortOption}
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

        <LibrarySections
          itemsByStatus={itemsByStatus}
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteClick}
          lists={lists}
          onAddToList={handleAddToList}
          expandedStatus={statusFilterFromUrl}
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
          itemStatus={getDeleteItem()?.status}
          onClose={() => {
            setDeleteItemId(null);
            setDeleteLockCount(0);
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

import { useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { DeleteConfirmModal } from "../components/delete-confirm-modal";
import { Spinner } from "../components/spinner/spinner";
import { AuthContext } from "../contexts/AuthContext";
import { DataContext } from "../contexts/DataContext";
import {
  AddItemModal,
  Filters,
  LibraryHeader,
  LibrarySections,
  useLibraryFilters,
  useLibraryGroups,
  useLibraryItems,
  type DownloadStatusFilter,
  type LengthInterval,
  type MediaTypeFilter,
  type RatingFilter,
  type SortOption,
} from "../features/library";
import { FirestoreService } from "../services/firestore";
import { RadarrService } from "../services/radarr";
import { SonarrService } from "../services/sonarr";
import type { ItemStatus } from "../state/item";
import type { TmdbEnrichedItem } from "../state/tmdb";
import "./library.scss";
import { PageWrapper } from "./page-wrapper";

/**
 * Library page component
 * Displays user's library with filtering, sorting, and item management
 */
export function Library() {
  const { user } = useContext(AuthContext);
  const { items, loading, refreshItems } = useLibraryItems();
  const { radarrMovies, sonarrSeries, refreshRadarrSonarr } =
    useContext(DataContext);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchParams] = useSearchParams();

  // Filter and sort state - initialize from URL params
  const [searchQuery, setSearchQuery] = useState(
    searchParams.get("search") || ""
  );
  const [sortOption, setSortOption] = useState<SortOption>(
    (searchParams.get("sort") as SortOption) || "added_date_desc"
  );
  const [mediaTypeFilter, setMediaTypeFilter] = useState<MediaTypeFilter>(
    (searchParams.get("mediaType") as MediaTypeFilter) || "all"
  );
  const [lengthIntervals, setLengthIntervals] = useState<LengthInterval[]>(
    () => {
      const lengthParam = searchParams.get("length");
      if (lengthParam) {
        return lengthParam
          .split(",")
          .filter((v): v is LengthInterval =>
            ["less_than_60", "60_90", "90_120", "more_than_120"].includes(v)
          );
      }
      return [];
    }
  );
  const [downloadStatusFilter, setDownloadStatusFilter] =
    useState<DownloadStatusFilter>(
      (searchParams.get("downloadStatus") as DownloadStatusFilter) || "all"
    );
  const [selectedDirector, setSelectedDirector] = useState<string | null>(
    () => {
      const directorParam = searchParams.get("director");
      return directorParam || null;
    }
  );
  const [selectedProductionCompany, setSelectedProductionCompany] = useState<
    string | null
  >(() => {
    const companyParam = searchParams.get("productionCompany");
    return companyParam || null;
  });
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>(
    (searchParams.get("rating") as RatingFilter) || "all"
  );

  // Status filter from URL (for section collapsing, not actual filtering)
  const statusFilterFromUrl = searchParams.get("status") as ItemStatus | null;

  /**
   * Gets all available directors and creators from items in the library
   */
  const availableDirectors = useMemo(() => {
    const directorsAndCreators = items
      .map((item) => {
        if (item.mediaType === "movie" && item.director) {
          return item.director;
        } else if (item.mediaType === "tv" && item.creator) {
          return item.creator;
        }
        return null;
      })
      .filter((name): name is string => name !== undefined && name !== null);
    // Remove duplicates and sort
    return Array.from(new Set(directorsAndCreators)).sort();
  }, [items]);

  /**
   * Gets all available production companies from items in the library
   */
  const availableProductionCompanies = useMemo(() => {
    const companies = items
      .filter((item) => item.productionCompany)
      .map((item) => item.productionCompany as string)
      .filter(
        (company): company is string =>
          company !== undefined && company !== null
      );
    // Remove duplicates and sort
    return Array.from(new Set(companies)).sort();
  }, [items]);

  /**
   * Updates URL params when filters change
   */
  useEffect(() => {
    const params = new URLSearchParams();
    if (searchQuery) params.set("search", searchQuery);
    if (sortOption !== "added_date_desc") params.set("sort", sortOption);
    if (mediaTypeFilter !== "all") params.set("mediaType", mediaTypeFilter);
    if (statusFilterFromUrl) params.set("status", statusFilterFromUrl);
    if (lengthIntervals.length > 0)
      params.set("length", lengthIntervals.join(","));
    if (downloadStatusFilter !== "all")
      params.set("downloadStatus", downloadStatusFilter);
    if (selectedDirector) params.set("director", selectedDirector);
    if (selectedProductionCompany)
      params.set("productionCompany", selectedProductionCompany);
    if (ratingFilter !== "all") params.set("rating", ratingFilter);

    const newUrl = params.toString()
      ? `${window.location.pathname}?${params.toString()}`
      : window.location.pathname;
    window.history.replaceState({}, "", newUrl);
  }, [
    searchQuery,
    sortOption,
    mediaTypeFilter,
    statusFilterFromUrl,
    lengthIntervals,
    downloadStatusFilter,
    selectedDirector,
    selectedProductionCompany,
    ratingFilter,
  ]);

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
    ratingFilter
  );

  // Group items by status
  const itemsByStatus = useLibraryGroups(filteredAndSortedItems);

  /**
   * Handles adding a new item
   */
  const handleAddItem = async (enrichedItem: TmdbEnrichedItem) => {
    if (!user) {
      throw new Error("User not authenticated");
    }

    // Create item data
    const itemData = {
      ...enrichedItem,
      status: "to_watch" as const,
    };

    await FirestoreService.createItem(user.uid, itemData);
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
      console.error("Failed to update item status:", error);
    }
  };

  /**
   * Handles delete button click - opens confirmation modal
   */
  const handleDeleteClick = (itemId: string) => {
    setDeleteItemId(itemId);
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
   * Checks if the item being deleted has downloaded files
   */
  const getDeleteItemHasFiles = (): boolean => {
    const item = getDeleteItem();
    if (!item) {
      return false;
    }
    if (item.mediaType === "movie") {
      const radarrMovie = radarrMovies.find(
        (movie) => movie.tmdbId === item.tmdbId
      );
      return (radarrMovie?.statistics.movieFileCount ?? 0) > 0;
    } else {
      const sonarrSeriesItem = sonarrSeries.find(
        (series) => series.tmdbId === item.tmdbId
      );
      return (sonarrSeriesItem?.statistics.episodeFileCount ?? 0) > 0;
    }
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
      console.error("Failed to delete files:", error);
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
      console.error("Failed to delete item:", error);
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
      console.error("Failed to delete item and files:", error);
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

  if (loading) {
    return (
      <PageWrapper>
        <div className="library-loading">
          <Spinner size="large" text="Loading library..." centered />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="library">
        <LibraryHeader onAddItem={() => setIsAddModalOpen(true)} />

        <Filters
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
        />

        <LibrarySections
          itemsByStatus={itemsByStatus}
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteClick}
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
          onClose={() => setDeleteItemId(null)}
          onDeleteFiles={handleDeleteFiles}
          onDeleteFromLibrary={handleDeleteFromLibrary}
          onDeleteBoth={handleDeleteBoth}
          isDeleting={isDeleting}
        />
      </div>
    </PageWrapper>
  );
}

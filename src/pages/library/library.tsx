import { useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { Spinner } from "../../components/spinner/spinner";
import { AuthContext } from "../../contexts/AuthContext";
import { DataContext } from "../../contexts/DataContext";
import { Filters } from "../../components/filters";
import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
} from "../../components/filters";
import {
  AddItemModal,
  LibraryHeader,
  LibrarySections,
  useLibraryFilters,
  useLibraryGroups,
  useLibraryItems,
} from "../../features/library";
import { useLists } from "../../features/lists";
import { FirestoreService } from "../../services/firestore";
import { RadarrService } from "../../services/radarr";
import { SonarrService } from "../../services/sonarr";
import type { ItemStatus } from "../../state/item";
import type { TmdbEnrichedItem } from "../../state/tmdb";
import "./library.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Library page component
 * Displays user's library with filtering, sorting, and item management
 */
export function Library() {
  const { user } = useContext(AuthContext);
  const { items, loading, refreshItems } = useLibraryItems();
  const { lists, loading: listsLoading, refreshLists } = useLists();
  const {
    radarrMovies,
    sonarrSeries,
    radarrSonarrLoaded,
    refreshRadarrSonarr,
  } = useContext(DataContext);

  /**
   * Loads Radarr/Sonarr data if not already loaded
   */
  useEffect(() => {
    if (!radarrSonarrLoaded) {
      refreshRadarrSonarr();
    }
  }, [radarrSonarrLoaded, refreshRadarrSonarr]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(true);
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
  const [selectedGenres, setSelectedGenres] = useState<number[]>(() => {
    const genresParam = searchParams.get("genres");
    if (genresParam) {
      return genresParam
        .split(",")
        .map((id) => parseInt(id, 10))
        .filter((id) => !isNaN(id));
    }
    return [];
  });
  const [yearIntervals, setYearIntervals] = useState<YearInterval[]>(() => {
    const yearParam = searchParams.get("years");
    if (yearParam) {
      return yearParam
        .split(",")
        .filter((v): v is YearInterval =>
          [
            "before_1940",
            "1940s",
            "1950s",
            "1960s",
            "1970s",
            "1980s",
            "1990s",
            "2000s",
            "2010s",
            "2020s",
          ].includes(v)
        );
    }
    return [];
  });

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
   * Gets all available genres from items in the library
   */
  const availableGenres = useMemo(() => {
    const genreMap = new Map<number, string>();
    items.forEach((item) => {
      if (item.genres && item.genres.length > 0) {
        item.genres.forEach((genre) => {
          genreMap.set(genre.id, genre.name);
        });
      }
    });
    // Convert to array and sort by name
    return Array.from(genreMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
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
    if (selectedGenres.length > 0)
      params.set("genres", selectedGenres.join(","));
    if (yearIntervals.length > 0) params.set("years", yearIntervals.join(","));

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
    selectedGenres,
    yearIntervals,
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
    ratingFilter,
    selectedGenres,
    yearIntervals
  );

  // Group items by status
  const itemsByStatus = useLibraryGroups(filteredAndSortedItems);

  /**
   * Checks if any filter is active (not at default state)
   */
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    sortOption !== "added_date_desc" ||
    mediaTypeFilter !== "all" ||
    lengthIntervals.length > 0 ||
    downloadStatusFilter !== "all" ||
    selectedDirector !== null ||
    selectedProductionCompany !== null ||
    ratingFilter !== "all" ||
    selectedGenres.length > 0 ||
    yearIntervals.length > 0;

  /**
   * Resets all filters to default state
   */
  const handleResetFilters = () => {
    setSearchQuery("");
    setSortOption("added_date_desc");
    setMediaTypeFilter("all");
    setLengthIntervals([]);
    setDownloadStatusFilter("all");
    setSelectedDirector(null);
    setSelectedProductionCompany(null);
    setRatingFilter("all");
    setSelectedGenres([]);
    setYearIntervals([]);
  };

  /**
   * Handles adding a new item
   */
  const handleAddItem = async (
    enrichedItem: TmdbEnrichedItem,
    seasonNumber?: number
  ) => {
    if (!user) {
      throw new Error("User not authenticated");
    }

    // Create item data
    const itemData = {
      ...enrichedItem,
      status: "to_watch" as const,
      seasonNumber,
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
   * Handles adding item to a list
   */
  const handleAddToList = async (listId: string, tmdbId: number) => {
    if (!user) {
      throw new Error("User not authenticated");
    }

    const list = lists.find((l) => l.id === listId);
    if (!list) {
      throw new Error("List not found");
    }

    // Add item to list
    await FirestoreService.updateList(listId, {
      tmdbIds: [...list.tmdbIds, tmdbId],
    });

    // Sync to linked rankings
    await FirestoreService.syncCollectionToRankings(listId, tmdbId);

    // Refresh lists
    await refreshLists();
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

        <div
          className={`library__filters-wrapper ${
            !isFiltersExpanded ? "library__filters-wrapper--collapsed" : ""
          }`}
        >
          <div
            className={`library__filters-header ${
              isFiltersExpanded ? "library__filters-header--expanded" : ""
            }`}
          >
            <div
              className="library__filters-header-content"
              onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
              role="button"
              tabIndex={0}
              aria-expanded={isFiltersExpanded}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setIsFiltersExpanded(!isFiltersExpanded);
                }
              }}
            >
              <div className="library__filters-toggle">
                <div className="library__filters-title-group">
                  <i className="fas fa-filter library__filters-icon" />
                  <h2 className="library__filters-title">Filters</h2>
                </div>
              </div>
              <button
                type="button"
                className="library__filters-reset"
                onClick={(e) => {
                  e.stopPropagation();
                  handleResetFilters();
                }}
                aria-label="Reset all filters"
                title="Reset all filters"
                style={{
                  visibility: hasActiveFilters ? "visible" : "hidden",
                  opacity: hasActiveFilters ? 1 : 0,
                  pointerEvents: hasActiveFilters ? "auto" : "none",
                }}
              >
                <i className="fas fa-times" />
              </button>
              <i
                className={`fas fa-chevron-down library__filters-arrow ${
                  isFiltersExpanded ? "library__filters-arrow--expanded" : ""
                }`}
              />
            </div>
          </div>
          {isFiltersExpanded && (
            <div className="library__filters-content">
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
                availableGenres={availableGenres}
                selectedGenres={selectedGenres}
                onGenresChange={setSelectedGenres}
                yearIntervals={yearIntervals}
                onYearIntervalsChange={setYearIntervals}
              />
            </div>
          )}
        </div>

        <LibrarySections
          itemsByStatus={itemsByStatus}
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteClick}
          lists={lists}
          listsLoading={listsLoading}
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

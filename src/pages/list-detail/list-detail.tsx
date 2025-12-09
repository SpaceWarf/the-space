import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Filters } from "../../components/filters";
import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
} from "../../components/filters";
import { Spinner } from "../../components/spinner/spinner";
import { AuthContext } from "../../contexts/AuthContext";
import {
  AddItemToListModal,
  CreateListModal,
  DeleteListModal,
  RemoveItemFromListModal,
} from "../../features/lists";
import {
  LibrarySections,
  useLibraryGroups,
  useLibraryItems,
} from "../../features/library";
import { FirestoreService } from "../../services/firestore";
import { where } from "firebase/firestore";
import type { ItemStatus } from "../../state/item";
import type { List } from "../../state/list";
import type { Ranking } from "../../state/ranking";
import { PageWrapper } from "../page-wrapper";
import "./list-detail.scss";

/**
 * ListDetail page component
 * Displays a single list with its items and filters
 */
export function ListDetail() {
  const { listId } = useParams<{ listId: string }>();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { items, refreshItems } = useLibraryItems();
  const [list, setList] = useState<List | null>(null);
  const [loading, setLoading] = useState(true);
  const [linkedRanking, setLinkedRanking] = useState<Ranking | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);
  const [removeItemId, setRemoveItemId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [searchParams] = useSearchParams();

  // Filter and sort state - initialize from URL params
  const [searchQuery, setSearchQuery] = useState(
    searchParams.get("search") || ""
  );
  const [sortOption, setSortOption] = useState<SortOption>(
    (searchParams.get("sort") as SortOption) || "title_asc"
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
      return genresParam.split(",").map(Number);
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

  /**
   * Fetches the list data
   */
  useEffect(() => {
    const fetchList = async () => {
      if (!listId || !user) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const listData = await FirestoreService.getList(listId);
        if (listData && listData.userId === user.uid) {
          setList(listData);
        } else {
          setList(null);
        }
      } catch (error) {
        console.error("Failed to fetch list:", error);
        setList(null);
      } finally {
        setLoading(false);
      }
    };

    fetchList();
  }, [listId, user]);

  /**
   * Fetches linked ranking for this collection
   */
  useEffect(() => {
    const fetchLinkedRanking = async () => {
      if (!listId || !user) {
        setLinkedRanking(null);
        return;
      }

      try {
        // Find rankings linked to this collection
        const rankings = await FirestoreService.getRankings(
          user.uid,
          where("listId", "==", listId)
        );
        // Take the first linked ranking (there should typically be only one)
        setLinkedRanking(rankings.length > 0 ? rankings[0] : null);
      } catch (error) {
        console.error("Failed to fetch linked ranking:", error);
        setLinkedRanking(null);
      }
    };

    fetchLinkedRanking();
  }, [listId, user]);

  /**
   * Gets items from library that match the list's TMDB IDs
   */
  const listItems = useMemo(() => {
    if (!list) {
      return [];
    }
    return items.filter((item) => list.tmdbIds.includes(item.tmdbId));
  }, [items, list]);

  /**
   * Gets available directors from list items
   */
  const availableDirectors = useMemo(() => {
    const directorsAndCreators = listItems
      .map((item) => {
        if (item.mediaType === "movie" && item.director) {
          return item.director;
        } else if (item.mediaType === "tv" && item.creator) {
          return item.creator;
        }
        return null;
      })
      .filter((name): name is string => name !== undefined && name !== null);
    return Array.from(new Set(directorsAndCreators)).sort();
  }, [listItems]);

  /**
   * Gets available production companies from list items
   */
  const availableProductionCompanies = useMemo(() => {
    const companies = listItems
      .filter((item) => item.productionCompany)
      .map((item) => item.productionCompany as string)
      .filter(
        (company): company is string =>
          company !== undefined && company !== null
      );
    return Array.from(new Set(companies)).sort();
  }, [listItems]);

  /**
   * Gets available genres from list items
   */
  const availableGenres = useMemo(() => {
    const genreMap = new Map<number, string>();
    listItems.forEach((item) => {
      item.genres?.forEach((genre) => {
        if (!genreMap.has(genre.id)) {
          genreMap.set(genre.id, genre.name);
        }
      });
    });
    return Array.from(genreMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [listItems]);

  /**
   * Filters and sorts list items
   */
  const filteredAndSortedItems = useMemo(() => {
    let filtered = [...listItems];

    // Search filter
    if (searchQuery.trim() !== "") {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(
        (item) =>
          item.title.toLowerCase().includes(query) ||
          item.overview?.toLowerCase().includes(query)
      );
    }

    // Media type filter
    if (mediaTypeFilter !== "all") {
      filtered = filtered.filter((item) => item.mediaType === mediaTypeFilter);
    }

    // Director filter
    if (selectedDirector) {
      filtered = filtered.filter((item) => {
        if (item.mediaType === "movie") {
          return item.director === selectedDirector;
        } else {
          return item.creator === selectedDirector;
        }
      });
    }

    // Production company filter
    if (selectedProductionCompany) {
      filtered = filtered.filter(
        (item) => item.productionCompany === selectedProductionCompany
      );
    }

    // Rating filter
    if (ratingFilter !== "all") {
      const minRating = Number(ratingFilter);
      filtered = filtered.filter(
        (item) => item.voteAverage && item.voteAverage >= minRating
      );
    }

    // Genre filter
    if (selectedGenres.length > 0) {
      filtered = filtered.filter((item) => {
        if (!item.genres || item.genres.length === 0) {
          return false;
        }
        return selectedGenres.some((genreId) =>
          item.genres.some((genre) => genre.id === genreId)
        );
      });
    }

    // Year filter
    if (yearIntervals.length > 0) {
      filtered = filtered.filter((item) => {
        if (!item.releaseDate) {
          return false;
        }
        const releaseYear = new Date(item.releaseDate).getFullYear();

        return yearIntervals.some((interval) => {
          switch (interval) {
            case "before_1940":
              return releaseYear < 1940;
            case "1940s":
              return releaseYear >= 1940 && releaseYear < 1950;
            case "1950s":
              return releaseYear >= 1950 && releaseYear < 1960;
            case "1960s":
              return releaseYear >= 1960 && releaseYear < 1970;
            case "1970s":
              return releaseYear >= 1970 && releaseYear < 1980;
            case "1980s":
              return releaseYear >= 1980 && releaseYear < 1990;
            case "1990s":
              return releaseYear >= 1990 && releaseYear < 2000;
            case "2000s":
              return releaseYear >= 2000 && releaseYear < 2010;
            case "2010s":
              return releaseYear >= 2010 && releaseYear < 2020;
            case "2020s":
              return releaseYear >= 2020 && releaseYear < 2030;
            default:
              return false;
          }
        });
      });
    }

    // Length filter (simplified - would need runtime data)
    if (lengthIntervals.length > 0) {
      // This would require runtime data, skipping for now
    }

    // Download status filter (simplified - would need Radarr/Sonarr data)
    if (downloadStatusFilter !== "all") {
      // This would require Radarr/Sonarr data, skipping for now
    }

    // Sort
    filtered.sort((a, b) => {
      switch (sortOption) {
        case "title_asc":
          return a.title.localeCompare(b.title);
        case "title_desc":
          return b.title.localeCompare(a.title);
        case "release_date_asc":
          return (
            new Date(a.releaseDate || 0).getTime() -
            new Date(b.releaseDate || 0).getTime()
          );
        case "release_date_desc":
          return (
            new Date(b.releaseDate || 0).getTime() -
            new Date(a.releaseDate || 0).getTime()
          );
        case "rating_asc":
          return (a.voteAverage || 0) - (b.voteAverage || 0);
        case "rating_desc":
          return (b.voteAverage || 0) - (a.voteAverage || 0);
        case "added_date_asc":
          return (
            new Date(a.createdAt || 0).getTime() -
            new Date(b.createdAt || 0).getTime()
          );
        case "added_date_desc":
          return (
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime()
          );
        default:
          return 0;
      }
    });

    return filtered;
  }, [
    listItems,
    searchQuery,
    sortOption,
    mediaTypeFilter,
    lengthIntervals,
    downloadStatusFilter,
    selectedDirector,
    selectedProductionCompany,
    ratingFilter,
    selectedGenres,
    yearIntervals,
  ]);

  /**
   * Groups filtered and sorted items by status
   */
  const itemsByStatus = useLibraryGroups(filteredAndSortedItems);

  /**
   * Checks if any filter is active (not at default state)
   */
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    sortOption !== "title_asc" ||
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
    setSortOption("title_asc");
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
   * Updates URL params when filters change
   */
  useEffect(() => {
    const params = new URLSearchParams();
    if (searchQuery) params.set("search", searchQuery);
    // title_asc is the default, so only set sort param if it's different
    if (sortOption !== "title_asc") params.set("sort", sortOption);
    if (mediaTypeFilter !== "all") params.set("mediaType", mediaTypeFilter);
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
    if (yearIntervals.length > 0)
      params.set("years", yearIntervals.join(","));

    const newUrl = params.toString()
      ? `${window.location.pathname}?${params.toString()}`
      : window.location.pathname;
    window.history.replaceState({}, "", newUrl);
  }, [
    searchQuery,
    sortOption,
    mediaTypeFilter,
    lengthIntervals,
    downloadStatusFilter,
    selectedDirector,
    selectedProductionCompany,
    ratingFilter,
    selectedGenres,
    yearIntervals,
  ]);

  /**
   * Handles refreshing list data after item is added
   */
  const handleItemAdded = async () => {
    if (!listId) {
      return;
    }
    // Refresh library items first to ensure new items are available
    await refreshItems();
    // Then refresh the list
    const updatedList = await FirestoreService.getList(listId);
    if (updatedList) {
      setList(updatedList);
    }
  };

  /**
   * Handles opening the remove item confirmation modal
   */
  const handleRemoveItemClick = (itemId: string) => {
    setRemoveItemId(itemId);
  };

  /**
   * Handles removing an item from the list
   */
  const handleRemoveItem = async () => {
    if (!list || !removeItemId) {
      return;
    }

    // Find the item to get its TMDB ID
    const item = listItems.find((i) => i.id === removeItemId);
    if (!item) {
      setRemoveItemId(null);
      return;
    }

    try {
      setIsRemoving(true);
      await FirestoreService.updateList(list.id, {
        tmdbIds: list.tmdbIds.filter((id) => id !== item.tmdbId),
      });

      // Sync to linked rankings (only remove from unranked)
      await FirestoreService.syncCollectionToRankings(
        list.id,
        undefined,
        item.tmdbId
      );

      // Refresh list data
      const updatedList = await FirestoreService.getList(list.id);
      if (updatedList) {
        setList(updatedList);
      }
      setRemoveItemId(null);
    } catch (error) {
      console.error("Failed to remove item from list:", error);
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
      console.error("Failed to update item status:", error);
    }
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
      // Refresh list data
      const updatedList = await FirestoreService.getList(list.id);
      if (updatedList) {
        setList(updatedList);
      }
      setIsEditModalOpen(false);
    } catch (error) {
      console.error("Failed to edit list:", error);
      throw error;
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
      navigate("/collections");
    } catch (error) {
      console.error("Failed to delete list:", error);
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <PageWrapper>
        <div className="list-detail-loading">
          <Spinner size="large" text="Loading list..." centered />
        </div>
      </PageWrapper>
    );
  }

  if (!list) {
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
        <div className="list-detail__header">
          <div className="list-detail__header-left">
            <button
              type="button"
              className="list-detail__back-button"
              onClick={() => navigate("/collections")}
              aria-label="Back to collections"
              title="Back to collections"
            >
              <i className="fas fa-arrow-left" />
            </button>
            <h1 className="list-detail__title">
              {list.name}
              <button
                type="button"
                className="list-detail__edit-button"
                onClick={() => setIsEditModalOpen(true)}
                aria-label="Edit collection name"
                title="Edit collection name"
              >
                <i className="fas fa-pen" />
              </button>
            </h1>
          </div>
          <div className="list-detail__header-actions">
            <button
              type="button"
              className="list-detail__add-button"
              onClick={() => setIsAddModalOpen(true)}
            >
              <i className="fas fa-plus" />
              <span>Add Item</span>
            </button>
            {linkedRanking && (
              <button
                type="button"
                className="list-detail__ranking-button"
                onClick={() => navigate(`/rankings/${linkedRanking.id}`)}
              >
                <i className="fas fa-ranking-star" />
                <span>View Ranking</span>
              </button>
            )}
            <button
              type="button"
              className="list-detail__delete-button"
              onClick={() => setIsDeleteModalOpen(true)}
            >
              <i className="fas fa-trash" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        <div
          className={`list-detail__filters-wrapper ${
            !isFiltersExpanded ? "list-detail__filters-wrapper--collapsed" : ""
          }`}
        >
          <div
            className={`list-detail__filters-header ${
              isFiltersExpanded ? "list-detail__filters-header--expanded" : ""
            }`}
          >
            <div
              className="list-detail__filters-header-content"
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
              <div className="list-detail__filters-toggle">
                <div className="list-detail__filters-title-group">
                  <i className="fas fa-filter list-detail__filters-icon" />
                  <h2 className="list-detail__filters-title">Filters</h2>
                </div>
              </div>
              <button
                type="button"
                className="list-detail__filters-reset"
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
                className={`fas fa-chevron-down list-detail__filters-arrow ${
                  isFiltersExpanded ? "list-detail__filters-arrow--expanded" : ""
                }`}
              />
            </div>
          </div>
          {isFiltersExpanded && (
            <div className="list-detail__filters-content">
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
                defaultSortOption="title_asc"
              />
            </div>
          )}
        </div>

        <LibrarySections
          itemsByStatus={itemsByStatus}
          onStatusChange={handleStatusChange}
          onDelete={handleRemoveItemClick}
        />

        <AddItemToListModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          list={list}
          onItemAdded={handleItemAdded}
        />

        <DeleteListModal
          isOpen={isDeleteModalOpen}
          listName={list.name}
          onClose={() => setIsDeleteModalOpen(false)}
          onDelete={handleDeleteList}
          isDeleting={isDeleting}
        />

        <CreateListModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onCreate={handleEditList}
          initialName={list.name}
          isEditing={true}
        />

        <RemoveItemFromListModal
          isOpen={removeItemId !== null}
          itemTitle={getRemoveItemTitle()}
          onClose={() => setRemoveItemId(null)}
          onRemove={handleRemoveItem}
          isRemoving={isRemoving}
        />
      </div>
    </PageWrapper>
  );
}


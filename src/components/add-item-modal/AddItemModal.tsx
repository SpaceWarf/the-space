import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BaseModal } from "../modal";
import { Spinner } from "../spinner/spinner";
import { UI_CONSTANTS } from "../../constants/ui";
import { TmdbService } from "../../services/tmdb";
import type {
  TmdbEnrichedItem,
  TmdbMovieDetailsResponse,
  TmdbMultiSearchResult,
  TmdbSeason,
  TmdbTvSeriesDetailsResponse,
} from "../../state/tmdb";
import { MetadataDisplay } from "./MetadataDisplay";
import { ModalActions } from "./ModalActions";
import { SearchSection } from "./SearchSection";
import { SeasonSelection } from "./SeasonSelection";
import { SelectedItemPreview } from "./SelectedItemPreview";
import "./add-item-modal.scss";

/** Where items are being added; drives titles, labels, and messages. */
export type AddItemDestination = "library" | "collection" | "ranking";

const DESTINATION_LABELS: Record<
  AddItemDestination,
  { name: string; noun: string }
> = {
  library: { name: "Library", noun: "library" },
  collection: { name: "Collection", noun: "collection" },
  ranking: { name: "Ranking", noun: "ranking" },
};

/**
 * Add item modal props
 */
type AddItemModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  /** Destination of the added items; controls titles and messages */
  destination: AddItemDestination;
  /** Called once per movie, or once per selected season for TV shows */
  onAddItem: (
    item: TmdbEnrichedItem,
    seasonNumber?: number
  ) => Promise<void>;
  /** Called once after every item was added successfully, before closing */
  onAdded?: () => Promise<void>;
  /** Whether an item with this identity already exists at the destination (duplicate detection + search badge) */
  isExisting: (tmdbId: number, mediaType: "movie" | "tv") => boolean;
  /** Season numbers of the given TV show that already exist at the destination */
  getExistingSeasons: (item: TmdbEnrichedItem) => Set<number>;
  /** Optional details-step notice (e.g. library auto-add); return null to hide */
  getNotice?: (item: TmdbEnrichedItem, selectedSeasons: number[]) => string | null;
};

/**
 * Add item modal component
 * Shared browse/search/details UI for adding items to the library, a collection, or a ranking
 */
export function AddItemModal({
  isOpen,
  onClose,
  destination,
  onAddItem,
  onAdded,
  isExisting,
  getExistingSeasons,
  getNotice,
}: AddItemModalProps) {
  const labels = DESTINATION_LABELS[destination];
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TmdbMultiSearchResult[]>(
    []
  );
  const [isSearching, setIsSearching] = useState(false);
  const [selectedItem, setSelectedItem] = useState<TmdbEnrichedItem | null>(
    null
  );
  const [fullDetails, setFullDetails] = useState<
    TmdbMovieDetailsResponse | TmdbTvSeriesDetailsResponse | null
  >(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [seasons, setSeasons] = useState<TmdbSeason[]>([]);
  const [selectedSeasons, setSelectedSeasons] = useState<number[]>([]);
  const [mediaTypeFilter, setMediaTypeFilter] = useState<
    "all" | "movie" | "tv"
  >("all");
  const [trendingItems, setTrendingItems] = useState<TmdbMultiSearchResult[]>(
    []
  );
  const [isLoadingTrending, setIsLoadingTrending] = useState(false);
  const [searchPage, setSearchPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // Refs for guarding stale async responses and managing focus
  const searchRequestIdRef = useRef(0);
  const selectionRequestIdRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  /**
   * Gets existing seasons for the selected TV show at the destination
   */
  const existingSeasons = useMemo(() => {
    if (!selectedItem || selectedItem.mediaType !== "tv") {
      return new Set<number>();
    }
    return getExistingSeasons(selectedItem);
  }, [selectedItem, getExistingSeasons]);

  /**
   * Fetch trending items when the modal opens
   */
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    setIsLoadingTrending(true);

    TmdbService.getTrending()
      .then((results) => {
        if (!cancelled) {
          setTrendingItems(results);
          setIsLoadingTrending(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTrendingItems([]);
          setIsLoadingTrending(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  /**
   * Handles search with debounce and stale-response guarding
   */
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setSearchPage(1);
      setTotalPages(1);
      return;
    }

    const timeoutId = setTimeout(async () => {
      const requestId = ++searchRequestIdRef.current;
      setIsSearching(true);
      setError(null);
      try {
        const response = await TmdbService.search(searchQuery.trim(), 1);
        // Guard against stale responses
        if (requestId !== searchRequestIdRef.current) {
          return;
        }
        // Filter out person results
        const filteredResults = response.results.filter(
          (result): result is TmdbMultiSearchResult =>
            result.media_type === "movie" || result.media_type === "tv"
        );
        setSearchResults(filteredResults);
        setSearchPage(1);
        setTotalPages(response.total_pages);
      } catch (err) {
        // Guard against stale responses
        if (requestId !== searchRequestIdRef.current) {
          return;
        }
        const errorMessage =
          err instanceof Error ? err.message : "Failed to search items";
        setError(errorMessage);
        setSearchResults([]);
      } finally {
        // Guard against stale responses
        if (requestId === searchRequestIdRef.current) {
          setIsSearching(false);
        }
      }
    }, UI_CONSTANTS.SEARCH_DEBOUNCE_DELAY);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  /**
   * Check if selected item is a duplicate (for movies) or has all seasons (for TV)
   */
  useEffect(() => {
    if (selectedItem) {
      if (selectedItem.mediaType === "movie") {
        setIsDuplicate(isExisting(selectedItem.tmdbId, "movie"));
      } else {
        // For TV shows, check if all seasons already exist at the destination
        const allSeasonsAdded =
          seasons.length > 0 &&
          seasons.every((season) => existingSeasons.has(season.season_number));
        setIsDuplicate(allSeasonsAdded);
      }
    } else {
      setIsDuplicate(false);
    }
  }, [selectedItem, isExisting, seasons, existingSeasons]);

  /**
   * Handles item selection with stale-response guarding
   */
  const handleItemSelect = async (result: TmdbMultiSearchResult) => {
    const requestId = ++selectionRequestIdRef.current;
    setIsLoadingDetails(true);
    setError(null);
    setIsDuplicate(false);
    setSelectedSeasons([]);
    setSeasons([]);
    setFullDetails(null);
    try {
      const enriched = await TmdbService.enrichItem(result);
      // Guard against stale responses
      if (requestId !== selectionRequestIdRef.current) {
        return;
      }
      setSelectedItem(enriched);

      // Load full details for displaying all metadata
      if (result.media_type === "movie") {
        const movieDetails = await TmdbService.getMovieDetails(result.id);
        if (requestId !== selectionRequestIdRef.current) {
          return;
        }
        setFullDetails(movieDetails);
      } else if (result.media_type === "tv") {
        const tvDetails = await TmdbService.getTvDetails(result.id);
        if (requestId !== selectionRequestIdRef.current) {
          return;
        }
        setFullDetails(tvDetails);
        // Load seasons for TV shows
        const tvSeasons = await TmdbService.getTvSeasons(result.id);
        if (requestId !== selectionRequestIdRef.current) {
          return;
        }
        // Filter out season 0 (specials) and only show seasons with episodes
        const validSeasons = tvSeasons.filter(
          (season) => season.season_number > 0 && season.episode_count > 0
        );
        setSeasons(validSeasons);
        // Pre-select seasons that don't already exist at the destination
        const existingSeasonsForShow = getExistingSeasons(enriched);
        const availableSeasons = validSeasons
          .filter((season) => !existingSeasonsForShow.has(season.season_number))
          .map((season) => season.season_number);
        setSelectedSeasons(availableSeasons);
      }
    } catch (err) {
      // Guard against stale responses
      if (requestId !== selectionRequestIdRef.current) {
        return;
      }
      const errorMessage =
        err instanceof Error ? err.message : "Failed to load item details";
      setError(errorMessage);
    } finally {
      // Guard against stale responses
      if (requestId === selectionRequestIdRef.current) {
        setIsLoadingDetails(false);
      }
    }
  };

  /**
   * Handles load more search results
   */
  const handleLoadMore = useCallback(async (): Promise<void> => {
    if (!searchQuery.trim() || isLoadingMore) {
      return;
    }

    const requestId = ++searchRequestIdRef.current;
    setIsLoadingMore(true);
    try {
      const nextPage = searchPage + 1;
      const response = await TmdbService.search(searchQuery.trim(), nextPage);
      // Guard against stale responses
      if (requestId !== searchRequestIdRef.current) {
        return;
      }
      const filteredResults = response.results.filter(
        (result): result is TmdbMultiSearchResult =>
          result.media_type === "movie" || result.media_type === "tv"
      );
      setSearchResults((prev) => {
        // Dedupe by media_type + id
        const existingKeys = new Set(
          prev.map((r) => `${r.media_type}-${r.id}`)
        );
        const newResults = filteredResults.filter(
          (r) => !existingKeys.has(`${r.media_type}-${r.id}`)
        );
        return [...prev, ...newResults];
      });
      setSearchPage(nextPage);
      setTotalPages(response.total_pages);
    } catch (err) {
      // Guard against stale responses
      if (requestId !== searchRequestIdRef.current) {
        return;
      }
      const errorMessage =
        err instanceof Error ? err.message : "Failed to load more results";
      setError(errorMessage);
    } finally {
      // Guard against stale responses
      if (requestId === searchRequestIdRef.current) {
        setIsLoadingMore(false);
      }
    }
  }, [searchQuery, searchPage, isLoadingMore]);

  /**
   * Handles retry on error
   */
  const handleRetry = useCallback((): void => {
    setError(null);
    // Re-trigger the search effect by resetting the request ID
    searchRequestIdRef.current = 0;
    setSearchQuery((prev) => prev);
  }, []);

  /**
   * Handles add item
   */
  const handleAddItem = async () => {
    if (!selectedItem) {
      return;
    }

    // For TV shows, require at least one season selected
    if (selectedItem.mediaType === "tv" && selectedSeasons.length === 0) {
      setError("Please select at least one season to add");
      return;
    }

    setIsAdding(true);
    setError(null);
    try {
      if (selectedItem.mediaType === "movie") {
        // For movies, add as single item
        await onAddItem(selectedItem);
      } else {
        // For TV shows, add one item per selected season
        for (const seasonNumber of selectedSeasons) {
          await onAddItem(selectedItem, seasonNumber);
        }
      }
      if (onAdded) {
        await onAdded();
      }
      handleClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to add item";
      setError(errorMessage);
    } finally {
      setIsAdding(false);
    }
  };

  /**
   * Handles modal close
   */
  const handleClose = () => {
    setSearchQuery("");
    setSearchResults([]);
    setSelectedItem(null);
    setFullDetails(null);
    setError(null);
    setIsDuplicate(false);
    setSeasons([]);
    setSelectedSeasons([]);
    setMediaTypeFilter("all");
    setTrendingItems([]);
    onClose();
  };

  /**
   * Handles season selection toggle
   */
  const handleSeasonToggle = (seasonNumber: number) => {
    setSelectedSeasons((prev) =>
      prev.includes(seasonNumber)
        ? prev.filter((n) => n !== seasonNumber)
        : [...prev, seasonNumber]
    );
  };

  /**
   * Handles select all available seasons
   */
  const handleSelectAllSeasons = () => {
    const availableSeasons = seasons
      .filter((season) => !existingSeasons.has(season.season_number))
      .map((season) => season.season_number);
    setSelectedSeasons(availableSeasons);
  };

  /**
   * Handles deselect all seasons
   */
  const handleDeselectAllSeasons = () => {
    setSelectedSeasons([]);
  };

  /**
   * Handles back button click
   */
  const handleBack = () => {
    setSelectedItem(null);
    setFullDetails(null);
    // Return focus to search input
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const notice =
    selectedItem && getNotice ? getNotice(selectedItem, selectedSeasons) : null;

  const addLabel = selectedItem
    ? selectedItem.mediaType === "tv"
      ? `Add ${selectedSeasons.length} Season${
          selectedSeasons.length !== 1 ? "s" : ""
        }`
      : `Add to ${labels.name}`
    : "";

  const footer =
    selectedItem && !isLoadingDetails ? (
      <ModalActions
        addLabel={addLabel}
        isDisabled={
          isDuplicate ||
          (selectedItem.mediaType === "tv" && selectedSeasons.length === 0)
        }
        isAdding={isAdding}
        onBack={handleBack}
        onAdd={handleAddItem}
        addButtonRef={addButtonRef}
      />
    ) : undefined;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        selectedItem && !isLoadingDetails
          ? `Add ${selectedItem.title} to ${labels.name}`
          : `Add Item to ${labels.name}`
      }
      footer={footer}
      className="add-item-modal"
    >
      <div className="add-item-modal__body">
        {/* Error - Display at top */}
        {error && (
          <div className="add-item-modal__error" role="alert">
            <span>{error}</span>
            {searchQuery.trim() && (
              <button
                type="button"
                className="add-item-modal__error-retry"
                onClick={handleRetry}
              >
                Try again
              </button>
            )}
          </div>
        )}

        {/* Duplicate message - Display at top */}
        {isDuplicate && selectedItem && (
          <div className="add-item-modal__success" role="status">
            {selectedItem.mediaType === "movie"
              ? `This movie is already in your ${labels.noun}`
              : `All seasons of this TV series are already in your ${labels.noun}`}
          </div>
        )}

        {/* Destination notice - Display at top */}
        {notice && selectedItem && !isDuplicate && (
          <div className="add-item-modal__success" role="status">
            {notice}
          </div>
        )}

        {!selectedItem ? (
          <SearchSection
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchResults={searchResults}
            isSearching={isSearching}
            onResultSelect={handleItemSelect}
            mediaTypeFilter={mediaTypeFilter}
            onMediaTypeFilterChange={setMediaTypeFilter}
            trendingItems={trendingItems}
            isLoadingTrending={isLoadingTrending}
            isExisting={(result) =>
              isExisting(result.id, result.media_type === "movie" ? "movie" : "tv")
            }
            searchInputRef={searchInputRef}
            hasMore={searchPage < totalPages}
            isLoadingMore={isLoadingMore}
            onLoadMore={handleLoadMore}
          />
        ) : (
          <>
            {/* Selected Item Details */}
            {isLoadingDetails ? (
              <div className="add-item-modal__loading">
                <Spinner size="small" variant="dots" />
                <span>Loading details...</span>
              </div>
            ) : (
              <>
                <SelectedItemPreview item={selectedItem} />

                {/* Season Selection for TV Shows */}
                {selectedItem.mediaType === "tv" && seasons.length > 0 && (
                  <SeasonSelection
                    seasons={seasons}
                    selectedSeasons={selectedSeasons}
                    existingSeasons={existingSeasons}
                    existingLabel={`Already in ${labels.noun}`}
                    onSeasonToggle={handleSeasonToggle}
                    onSelectAll={handleSelectAllSeasons}
                    onDeselectAll={handleDeselectAllSeasons}
                  />
                )}

                {/* Full Metadata Display */}
                {fullDetails && (
                  <MetadataDisplay item={selectedItem} fullDetails={fullDetails} />
                )}
              </>
            )}
          </>
        )}
      </div>
    </BaseModal>
  );
}

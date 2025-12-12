import { useContext, useEffect, useMemo, useState } from "react";
import { BaseModal } from "../../../components/modal";
import { Spinner } from "../../../components/spinner/spinner";
import { UI_CONSTANTS } from "../../../constants/ui";
import { AuthContext } from "../../../contexts/AuthContext";
import { FirestoreService } from "../../../services/firestore";
import { TmdbService } from "../../../services/tmdb";
import type {
  TmdbEnrichedItem,
  TmdbMovieDetailsResponse,
  TmdbMultiSearchResult,
  TmdbTvSeriesDetailsResponse,
} from "../../../state/tmdb";
import type { Ranking } from "../../../state/ranking";
import { extractListItemMetadata } from "../../../state/list";
import { useLibraryItems } from "../../library";
import { MetadataDisplay } from "./AddItemToRankingModal/MetadataDisplay";
import { ModalActions } from "./AddItemToRankingModal/ModalActions";
import { SearchSection } from "./AddItemToRankingModal/SearchSection";
import { SeasonSelection } from "./AddItemToRankingModal/SeasonSelection";
import { SelectedItemPreview } from "./AddItemToRankingModal/SelectedItemPreview";
import "../styles/add-item-to-ranking-modal.scss";

type AddItemToRankingModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  /** The ranking to add items to */
  ranking: Ranking | null;
  /** Handler when item is added */
  onItemAdded: () => Promise<void>;
};

/**
 * AddItemToRankingModal component
 * Modal for adding items to a ranking
 * If item is not in library, it will be added to library first
 */
export function AddItemToRankingModal({
  isOpen,
  onClose,
  ranking,
  onItemAdded,
}: AddItemToRankingModalProps) {
  const { user } = useContext(AuthContext);
  const { items, refreshItems } = useLibraryItems();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TmdbMultiSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedItem, setSelectedItem] = useState<TmdbEnrichedItem | null>(null);
  const [fullDetails, setFullDetails] = useState<
    TmdbMovieDetailsResponse | TmdbTvSeriesDetailsResponse | null
  >(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAlreadyInRanking, setIsAlreadyInRanking] = useState(false);
  const [isInLibrary, setIsInLibrary] = useState(false);
  const [seasons, setSeasons] = useState<import("../../../state/tmdb").TmdbSeason[]>([]);
  const [selectedSeasons, setSelectedSeasons] = useState<number[]>([]);

  /**
   * Handles search with debounce
   */
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      setError(null);
      try {
        const response = await TmdbService.search(searchQuery.trim(), 1);
        // Filter out person results
        const filteredResults = response.results.filter(
          (result): result is TmdbMultiSearchResult =>
            result.media_type === "movie" || result.media_type === "tv"
        );
        setSearchResults(filteredResults);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to search items";
        setError(errorMessage);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, UI_CONSTANTS.SEARCH_DEBOUNCE_DELAY);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  /**
   * Get existing seasons in ranking for the selected TV show
   */
  const existingSeasons = useMemo(() => {
    if (!selectedItem || !ranking || selectedItem.mediaType !== "tv") {
      return new Set<number>();
    }
    const existing = new Set<number>();
    [...(ranking.items || []), ...(ranking.unrankedItems || [])].forEach((item) => {
      if (item.tmdbId === selectedItem.tmdbId && item.seasonNumber !== undefined) {
        existing.add(item.seasonNumber);
      }
    });
    return existing;
  }, [selectedItem, ranking]);

  /**
   * Check if selected item is already in ranking or library
   */
  useEffect(() => {
    if (selectedItem && ranking) {
      // For TV shows, check if any selected season is already in ranking
      if (selectedItem.mediaType === "tv" && selectedSeasons.length > 0) {
        const inRanking = selectedSeasons.some((seasonNum) => {
          return (
            ranking.items.some(
              (item) => item.tmdbId === selectedItem.tmdbId && item.seasonNumber === seasonNum
            ) ||
            (ranking.unrankedItems?.some(
              (item) => item.tmdbId === selectedItem.tmdbId && item.seasonNumber === seasonNum
            ) ?? false)
          );
        });
        setIsAlreadyInRanking(inRanking);
      } else {
        // For movies or TV shows with no seasons selected
        const inRanking =
          ranking.items.some((item) => item.tmdbId === selectedItem.tmdbId) ||
          (ranking.unrankedItems?.some((item) => item.tmdbId === selectedItem.tmdbId) ?? false);
        setIsAlreadyInRanking(inRanking);
      }

      // Check if item is in library (for movies) or if any selected season is in library (for TV shows)
      if (selectedItem.mediaType === "movie") {
        const inLibrary = items.some(
          (item) =>
            item.tmdbId === selectedItem.tmdbId &&
            item.mediaType === selectedItem.mediaType
        );
        setIsInLibrary(inLibrary);
      } else if (selectedSeasons.length > 0) {
        const inLibrary = selectedSeasons.some((seasonNum) =>
          items.some(
            (item) =>
              item.tmdbId === selectedItem.tmdbId &&
              item.mediaType === selectedItem.mediaType &&
              item.seasonNumber === seasonNum
          )
        );
        setIsInLibrary(inLibrary);
      } else {
        setIsInLibrary(false);
      }
    } else {
      setIsAlreadyInRanking(false);
      setIsInLibrary(false);
    }
  }, [selectedItem, ranking, items, selectedSeasons]);

  /**
   * Handles item selection
   */
  const handleItemSelect = async (result: TmdbMultiSearchResult) => {
    setIsLoadingDetails(true);
    setError(null);
    setIsAlreadyInRanking(false);
    setIsInLibrary(false);
    setSeasons([]);
    setSelectedSeasons([]);
    try {
      const enriched = await TmdbService.enrichItem(result);
      setSelectedItem(enriched);

      // Load full details for displaying all metadata
      if (result.media_type === "movie") {
        const movieDetails = await TmdbService.getMovieDetails(result.id);
        setFullDetails(movieDetails);
      } else if (result.media_type === "tv") {
        const tvDetails = await TmdbService.getTvDetails(result.id);
        setFullDetails(tvDetails);
        // Load seasons for TV shows
        const tvSeasons = await TmdbService.getTvSeasons(result.id);
        // Filter out season 0 (specials) and only show seasons with episodes
        const validSeasons = tvSeasons.filter(
          (season) => season.season_number > 0 && season.episode_count > 0
        );
        setSeasons(validSeasons);
        // Pre-select seasons that aren't already in ranking
        // Note: existingSeasons is computed from ranking prop, which might be stale
        // The actual duplicate check happens in handleAddItem where we fetch the latest ranking
        const currentExistingSeasons = new Set<number>();
        if (ranking) {
          [...(ranking.items || []), ...(ranking.unrankedItems || [])].forEach((item) => {
            if (item.tmdbId === result.id && item.seasonNumber !== undefined) {
              currentExistingSeasons.add(item.seasonNumber);
            }
          });
        }
        const availableSeasons = validSeasons
          .filter((season) => !currentExistingSeasons.has(season.season_number))
          .map((season) => season.season_number);
        setSelectedSeasons(availableSeasons);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to load item details";
      setError(errorMessage);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  /**
   * Handles season toggle
   */
  const handleSeasonToggle = (seasonNumber: number) => {
    setSelectedSeasons((prev) =>
      prev.includes(seasonNumber)
        ? prev.filter((n) => n !== seasonNumber)
        : [...prev, seasonNumber]
    );
  };

  /**
   * Handles selecting all available seasons
   */
  const handleSelectAllSeasons = () => {
    const availableSeasons = seasons
      .filter((season) => !existingSeasons.has(season.season_number))
      .map((season) => season.season_number);
    setSelectedSeasons(availableSeasons);
  };

  /**
   * Handles deselecting all seasons
   */
  const handleDeselectAllSeasons = () => {
    setSelectedSeasons([]);
  };

  /**
   * Handles adding item to ranking
   */
  const handleAddItem = async () => {
    if (!selectedItem || !ranking || !user) {
      return;
    }

    if (isAlreadyInRanking) {
      setError("Item is already in the ranking");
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
      // Get the latest ranking to check for duplicates
      const currentRanking = await FirestoreService.getRanking(ranking.id);
      if (!currentRanking) {
        throw new Error("Ranking not found");
      }

      if (selectedItem.mediaType === "tv") {
        // Build up array of new items to add
        const newUnrankedItems: Array<import("../../../state/list").ListItemMetadata> = [];
        
        // Process each selected season
        for (const seasonNumber of selectedSeasons) {
          // Check if this specific season is already in ranking
          const isDuplicate = currentRanking.items.some(
            (item) =>
              item.tmdbId === selectedItem.tmdbId && item.seasonNumber === seasonNumber
          ) ||
            (currentRanking.unrankedItems?.some(
              (item) =>
                item.tmdbId === selectedItem.tmdbId && item.seasonNumber === seasonNumber
            ) ?? false);

          if (isDuplicate) {
            continue; // Skip this season
          }

          // Check if this season is in library, if not add it
          const seasonInLibrary = items.some(
            (item) =>
              item.tmdbId === selectedItem.tmdbId &&
              item.mediaType === selectedItem.mediaType &&
              item.seasonNumber === seasonNumber
          );

          if (!seasonInLibrary) {
            await FirestoreService.createItem(user.uid, {
              ...selectedItem,
              status: "to_watch" as const,
              seasonNumber,
            });
            await refreshItems();
          }

          // Add season metadata to array
          const itemMetadata = extractListItemMetadata({
            ...selectedItem,
            seasonNumber,
          });
          newUnrankedItems.push(itemMetadata);
        }

        // Update ranking once with all new items
        if (newUnrankedItems.length > 0) {
          await FirestoreService.updateRanking(ranking.id, {
            unrankedItems: [...(currentRanking.unrankedItems || []), ...newUnrankedItems],
          });
        }
      } else {
        // For movies, add directly
        if (!isInLibrary) {
          await FirestoreService.createItem(user.uid, {
            ...selectedItem,
            status: "to_watch" as const,
          });
          await refreshItems();
        }

        // Add item to ranking's unranked list with metadata
        const itemMetadata = extractListItemMetadata(selectedItem);
        await FirestoreService.updateRanking(ranking.id, {
          unrankedItems: [...(currentRanking.unrankedItems || []), itemMetadata],
        });
      }

      await onItemAdded();
      handleClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to add item to ranking";
      setError(errorMessage);
    } finally {
      setIsAdding(false);
    }
  };

  /**
   * Handles modal close
   */
  const handleClose = () => {
    if (isAdding) {
      return;
    }
    setSearchQuery("");
    setSearchResults([]);
    setSelectedItem(null);
    setFullDetails(null);
    setError(null);
    setIsAlreadyInRanking(false);
    setIsInLibrary(false);
    setSeasons([]);
    setSelectedSeasons([]);
    onClose();
  };

  const footer =
    selectedItem && !isLoadingDetails ? (
      <ModalActions
        isAdding={isAdding}
        isAlreadyInRanking={isAlreadyInRanking}
        onCancel={handleClose}
        onAdd={handleAddItem}
      />
    ) : undefined;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Add Item to Ranking"
      footer={footer}
      className="add-item-to-ranking-modal"
    >
      <div className="add-item-to-ranking-modal__body">
        {/* Error - Display at top */}
        {error && (
          <div className="add-item-to-ranking-modal__error" role="alert">
            {error}
          </div>
        )}

        {/* Already in ranking message */}
        {isAlreadyInRanking && selectedItem && (
          <div className="add-item-to-ranking-modal__success" role="status">
            This {selectedItem.mediaType === "movie" ? "movie" : "TV series"} is
            already in the ranking
          </div>
        )}

        {/* Not in library message */}
        {!isInLibrary && !isAlreadyInRanking && selectedItem && (
          <div className="add-item-to-ranking-modal__success" role="status">
            This item is not in your library. Adding it to the ranking will also
            add it to your library.
          </div>
        )}

        {!selectedItem ? (
          <SearchSection
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            isSearching={isSearching}
            searchResults={searchResults}
            onItemSelect={handleItemSelect}
          />
        ) : (
          <>
            {/* Selected Item Details */}
            {isLoadingDetails ? (
              <div className="add-item-to-ranking-modal__loading">
                <Spinner size="small" variant="dots" />
                <span>Loading details...</span>
              </div>
            ) : (
              <>
                <SelectedItemPreview
                  selectedItem={selectedItem}
                  fullDetails={fullDetails}
                />
                {selectedItem.mediaType === "tv" && seasons.length > 0 && (
                  <SeasonSelection
                    seasons={seasons}
                    selectedSeasons={selectedSeasons}
                    existingSeasons={existingSeasons}
                    onSeasonToggle={handleSeasonToggle}
                    onSelectAll={handleSelectAllSeasons}
                    onDeselectAll={handleDeselectAllSeasons}
                  />
                )}
                {fullDetails && (
                  <MetadataDisplay
                    selectedItem={selectedItem}
                    fullDetails={fullDetails}
                  />
                )}
              </>
            )}
          </>
        )}
      </div>
    </BaseModal>
  );
}


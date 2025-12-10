import { useContext, useEffect, useState } from "react";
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
import { SeasonsDisplay } from "./AddItemToRankingModal/SeasonsDisplay";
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
   * Check if selected item is already in ranking or library
   */
  useEffect(() => {
    if (selectedItem && ranking) {
      const inRanking =
        ranking.items.some((item) => item.tmdbId === selectedItem.tmdbId) ||
        (ranking.unrankedItems?.some((item) => item.tmdbId === selectedItem.tmdbId) ?? false);
      setIsAlreadyInRanking(inRanking);

      const inLibrary = items.some(
        (item) =>
          item.tmdbId === selectedItem.tmdbId &&
          item.mediaType === selectedItem.mediaType
      );
      setIsInLibrary(inLibrary);
    } else {
      setIsAlreadyInRanking(false);
      setIsInLibrary(false);
    }
  }, [selectedItem, ranking, items]);

  /**
   * Handles item selection
   */
  const handleItemSelect = async (result: TmdbMultiSearchResult) => {
    setIsLoadingDetails(true);
    setError(null);
    setIsAlreadyInRanking(false);
    setIsInLibrary(false);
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

    setIsAdding(true);
    setError(null);
    try {
      // If item is not in library, add it first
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
        unrankedItems: [...(ranking.unrankedItems || []), itemMetadata],
      });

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
                {fullDetails && (
                  <>
                    <MetadataDisplay
                      selectedItem={selectedItem}
                      fullDetails={fullDetails}
                    />
                    {selectedItem.mediaType === "tv" &&
                      (fullDetails as TmdbTvSeriesDetailsResponse).seasons &&
                      (fullDetails as TmdbTvSeriesDetailsResponse).seasons.length >
                        0 && (
                        <SeasonsDisplay
                          seasons={
                            (fullDetails as TmdbTvSeriesDetailsResponse).seasons
                          }
                        />
                      )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </BaseModal>
  );
}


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
  TmdbSeason,
  TmdbTvSeriesDetailsResponse,
} from "../../../state/tmdb";
import type { List } from "../../../state/list";
import { extractListItemMetadata } from "../../../state/list";
import { useLibraryItems } from "../../library";
import { MetadataDisplay } from "./AddItemToListModal/MetadataDisplay";
import { ModalActions } from "./AddItemToListModal/ModalActions";
import { SearchSection } from "./AddItemToListModal/SearchSection";
import { SelectedItemPreview } from "./AddItemToListModal/SelectedItemPreview";
import { SeasonSelection } from "./AddItemToListModal/SeasonSelection";
import "../styles/add-item-to-list-modal.scss";

type AddItemToListModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  /** The list to add items to */
  list: List | null;
  /** Handler when item is added */
  onItemAdded: () => Promise<void>;
};

/**
 * AddItemToListModal component
 * Modal for adding items to a list
 * If item is not in library, it will be added to library first
 */
export function AddItemToListModal({
  isOpen,
  onClose,
  list,
  onItemAdded,
}: AddItemToListModalProps) {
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
  const [isAlreadyInList, setIsAlreadyInList] = useState(false);
  const [isInLibrary, setIsInLibrary] = useState(false);
  const [seasons, setSeasons] = useState<TmdbSeason[]>([]);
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
   * Gets existing seasons for the selected TV show in the collection
   */
  const existingSeasons = useMemo(() => {
    if (!selectedItem || !list || selectedItem.mediaType !== "tv") {
      return new Set<number>();
    }
    return new Set(
      list.items
        .filter(
          (item) =>
            item.tmdbId === selectedItem.tmdbId &&
            item.seasonNumber !== undefined
        )
        .map((item) => item.seasonNumber!)
    );
  }, [selectedItem, list]);

  /**
   * Check if selected item is already in list or library
   */
  useEffect(() => {
    if (selectedItem && list) {
      // For TV shows, check if all available seasons are already in the list
      if (selectedItem.mediaType === "tv") {
        const availableSeasons = seasons.filter(
          (season) => !existingSeasons.has(season.season_number)
        );
        // If there are no available seasons, the item is already fully in the list
        setIsAlreadyInList(availableSeasons.length === 0 && seasons.length > 0);
      } else {
        // For movies, check if it's already in the list
        const inList = list.items.some(
          (listItem) => listItem.tmdbId === selectedItem.tmdbId
        );
        setIsAlreadyInList(inList);
      }

      const inLibrary = items.some(
        (item) =>
          item.tmdbId === selectedItem.tmdbId &&
          item.mediaType === selectedItem.mediaType
      );
      setIsInLibrary(inLibrary);
    } else {
      setIsAlreadyInList(false);
      setIsInLibrary(false);
    }
  }, [selectedItem, list, items, seasons, existingSeasons]);

  /**
   * Handles item selection
   */
  const handleItemSelect = async (result: TmdbMultiSearchResult) => {
    setIsLoadingDetails(true);
    setError(null);
    setIsAlreadyInList(false);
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
        // Pre-select seasons that aren't already in collection
        const existingSeasonsForShow = new Set(
          list?.items
            .filter(
              (item) =>
                item.tmdbId === result.id &&
                item.seasonNumber !== undefined
            )
            .map((item) => item.seasonNumber!) || []
        );
        const availableSeasons = validSeasons
          .filter((season) => !existingSeasonsForShow.has(season.season_number))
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
   * Handles adding item to list
   */
  const handleAddItem = async () => {
    if (!selectedItem || !list || !user) {
      return;
    }

    // For TV shows, require at least one season selected
    if (selectedItem.mediaType === "tv" && selectedSeasons.length === 0) {
      setError("Please select at least one season to add");
      return;
    }

    if (isAlreadyInList) {
      setError("Item is already in the collection");
      return;
    }

    setIsAdding(true);
    setError(null);
    try {
      // Fetch the latest list to ensure we have current state
      const currentList = await FirestoreService.getList(list.id);
      if (!currentList) {
        throw new Error("List not found");
      }

      if (selectedItem.mediaType === "movie") {
        // For movies, add as single item
        // If item is not in library, add it first
        if (!isInLibrary) {
          await FirestoreService.createItem(user.uid, {
            ...selectedItem,
            status: "to_watch" as const,
          });
          await refreshItems();
        }

        // Add item to list with metadata
        const itemMetadata = extractListItemMetadata(selectedItem);
        
        // Check for duplicates
        const isDuplicate = currentList.items.some(
          (listItem) => listItem.tmdbId === itemMetadata.tmdbId
        );
        
        if (!isDuplicate) {
          await FirestoreService.updateList(list.id, {
            items: [...currentList.items, itemMetadata],
          });

          // Sync to linked rankings
          await FirestoreService.syncCollectionToRankings(
            list.id,
            itemMetadata
          );
        }
      } else {
        // For TV shows, add one item per selected season
        const itemsToAdd: ReturnType<typeof extractListItemMetadata>[] = [];
        
        for (const seasonNumber of selectedSeasons) {
          // Check if this season is already in the collection
          const isSeasonInList = currentList.items.some(
            (listItem) =>
              listItem.tmdbId === selectedItem.tmdbId &&
              listItem.seasonNumber === seasonNumber
          );
          
          if (!isSeasonInList) {
            // Check if this season is already in the library
            const isSeasonInLibrary = items.some(
              (item) =>
                item.tmdbId === selectedItem.tmdbId &&
                item.mediaType === "tv" &&
                item.seasonNumber === seasonNumber
            );
            
            // If not in library, add it first
            if (!isSeasonInLibrary) {
              await FirestoreService.createItem(user.uid, {
                ...selectedItem,
                seasonNumber,
                status: "to_watch" as const,
              });
            }
            
            // Create item with season number for collection
            const itemWithSeason = {
              ...selectedItem,
              seasonNumber,
            };
            const itemMetadata = extractListItemMetadata(itemWithSeason);
            itemsToAdd.push(itemMetadata);
          }
        }
        
        // Refresh items to get the newly added library items
        if (itemsToAdd.length > 0) {
          await refreshItems();
        }
        
        if (itemsToAdd.length > 0) {
          // Add all selected seasons to the list
          await FirestoreService.updateList(list.id, {
            items: [...currentList.items, ...itemsToAdd],
          });

          // Sync each season to linked rankings
          for (const itemMetadata of itemsToAdd) {
            await FirestoreService.syncCollectionToRankings(
              list.id,
              itemMetadata
            );
          }
        }
      }

      await onItemAdded();
      handleClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to add item to collection";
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
    setIsAlreadyInList(false);
    setIsInLibrary(false);
    setSeasons([]);
    setSelectedSeasons([]);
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

  const footer =
    selectedItem && !isLoadingDetails ? (
      <ModalActions
        isAdding={isAdding}
        isAlreadyInList={isAlreadyInList}
        isInLibrary={isInLibrary}
        onBack={() => {
          setSelectedItem(null);
          setFullDetails(null);
        }}
        onAdd={handleAddItem}
      />
    ) : undefined;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Add Item to Collection"
      footer={footer}
      className="add-item-to-list-modal"
    >
      <div className="add-item-to-list-modal__body">
        {/* Error - Display at top */}
        {error && (
          <div className="add-item-to-list-modal__error" role="alert">
            {error}
          </div>
        )}

        {/* Already in list message */}
        {isAlreadyInList && selectedItem && (
          <div className="add-item-to-list-modal__success" role="status">
            This {selectedItem.mediaType === "movie" ? "movie" : "TV series"} is
            already in the collection
          </div>
        )}

        {/* Not in library message */}
        {!isInLibrary && !isAlreadyInList && selectedItem && (
          <div className="add-item-to-list-modal__success" role="status">
            This item is not in your library. Adding it to the collection will
            also add it to your library.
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
              <div className="add-item-to-list-modal__loading">
                <Spinner size="small" variant="dots" />
                <span>Loading details...</span>
              </div>
            ) : (
              <>
                <SelectedItemPreview selectedItem={selectedItem} />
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

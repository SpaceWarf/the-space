import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { MediaRow } from "../../../components/media-row";
import { Spinner } from "../../../components/spinner/spinner";
import { UI_CONSTANTS } from "../../../constants/ui";
import { useToast } from "../../../hooks/useToast";
import { FirestoreService } from "../../../services/firestore";
import { TmdbService } from "../../../services/tmdb";
import type { ItemDeleteLock } from "../../../state/item-delete-lock";
import type {
  TmdbEnrichedItem,
  TmdbMultiSearchResult,
} from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/manage-item-lock-section.scss";

/**
 * Manage item lock section component
 * Allows searching for items and managing their lock counts
 */
export function ManageItemLockSection() {
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchResults, setSearchResults] = useState<TmdbMultiSearchResult[]>(
    []
  );
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [selectedItem, setSelectedItem] = useState<TmdbEnrichedItem | null>(
    null
  );
  const [lockInfo, setLockInfo] = useState<ItemDeleteLock | null>(null);
  const [loadingLock, setLoadingLock] = useState<boolean>(false);
  const [resettingLock, setResettingLock] = useState<boolean>(false);
  const [syncingLock, setSyncingLock] = useState<boolean>(false);
  const [resettingAdminLock, setResettingAdminLock] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeResultIndex, setActiveResultIndex] = useState<number>(-1);
  // Monotonic request id: a slow earlier search can never overwrite a newer one
  const searchRequestId = useRef<number>(0);

  /**
   * Searches for items when search query changes (debounced, race-guarded)
   */
  useEffect(() => {
    const requestId = searchRequestId.current + 1;
    searchRequestId.current = requestId;

    const searchItems = async (): Promise<void> => {
      const query = searchQuery.trim();
      if (!query) {
        setSearchResults([]);
        setSelectedItem(null);
        setLockInfo(null);
        setActiveResultIndex(-1);
        return;
      }

      // Check if query is a number (TMDB ID)
      const tmdbIdMatch = query.match(/^\d+$/);
      if (tmdbIdMatch) {
        const tmdbId = parseInt(tmdbIdMatch[0], 10);
        try {
          setIsSearching(true);
          setError(null);
          // Try movie first, then TV
          try {
            const enriched = await TmdbService.enrichItemFromId(
              tmdbId,
              "movie"
            );
            if (searchRequestId.current !== requestId) return;
            setSelectedItem(enriched);
            setSearchResults([]);
            setActiveResultIndex(-1);
            await loadLockInfo(tmdbId);
          } catch {
            if (searchRequestId.current !== requestId) return;
            try {
              const enriched = await TmdbService.enrichItemFromId(tmdbId, "tv");
              if (searchRequestId.current !== requestId) return;
              setSelectedItem(enriched);
              setSearchResults([]);
              setActiveResultIndex(-1);
              await loadLockInfo(tmdbId);
            } catch {
              if (searchRequestId.current !== requestId) return;
              setError("Item not found with that TMDB ID");
              setSelectedItem(null);
              setLockInfo(null);
            }
          }
        } catch (err) {
          if (searchRequestId.current !== requestId) return;
          const errorMessage =
            err instanceof Error ? err.message : "Failed to search for item";
          setError(errorMessage);
          ErrorHandler.handle(err, "Search Item by TMDB ID");
        } finally {
          if (searchRequestId.current === requestId) {
            setIsSearching(false);
          }
        }
        return;
      }

      // Search by title
      try {
        setIsSearching(true);
        setError(null);
        const response = await TmdbService.search(query, 1);
        if (searchRequestId.current !== requestId) return;
        // Filter to only movies and TV shows
        const filteredResults = response.results.filter(
          (result) =>
            result.media_type === "movie" || result.media_type === "tv"
        );
        setSearchResults(filteredResults);
        setSelectedItem(null);
        setLockInfo(null);
        setActiveResultIndex(-1);
      } catch (err) {
        if (searchRequestId.current !== requestId) return;
        const errorMessage =
          err instanceof Error ? err.message : "Failed to search";
        setError(errorMessage);
        ErrorHandler.handle(err, "Search Items");
      } finally {
        if (searchRequestId.current === requestId) {
          setIsSearching(false);
        }
      }
    };

    const timeoutId = setTimeout(() => {
      void searchItems();
    }, UI_CONSTANTS.SEARCH_DEBOUNCE_DELAY);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  /**
   * Loads lock information for a TMDB ID
   */
  const loadLockInfo = async (tmdbId: number): Promise<void> => {
    try {
      setLoadingLock(true);
      setError(null);
      const lock = await FirestoreService.getDeleteLock(tmdbId);
      setLockInfo(lock);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to load lock information";
      setError(errorMessage);
      ErrorHandler.handle(err, "Load Lock Info");
    } finally {
      setLoadingLock(false);
    }
  };

  /**
   * Handles selecting a search result
   */
  const handleSelectResult = async (result: TmdbMultiSearchResult): Promise<void> => {
    try {
      setIsSearching(true);
      setError(null);
      const enriched = await TmdbService.enrichItem(result);
      setSelectedItem(enriched);
      setSearchResults([]);
      setActiveResultIndex(-1);
      await loadLockInfo(enriched.tmdbId);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to load item details";
      setError(errorMessage);
      ErrorHandler.handle(err, "Load Item Details");
    } finally {
      setIsSearching(false);
    }
  };

  /**
   * Handles ArrowUp/ArrowDown navigation over search results by moving focus
   * between the result buttons; Enter then activates the focused button
   * natively, keeping every result tabbable.
   */
  const handleResultsKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    const container = event.currentTarget;
    const buttons = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".media-row--button")
    );
    if (buttons.length === 0) {
      return;
    }
    event.preventDefault();
    const current = buttons.findIndex((button) => button === document.activeElement);
    const next =
      event.key === "ArrowDown"
        ? current < 0
          ? 0
          : (current + 1) % buttons.length
        : current < 0
          ? buttons.length - 1
          : (current - 1 + buttons.length) % buttons.length;
    setActiveResultIndex(next);
    buttons[next]?.focus();
    buttons[next]?.scrollIntoView({ block: "nearest" });
  };

  /**
   * Handles resetting lock count to 0
   */
  const handleResetLock = async (): Promise<void> => {
    if (!selectedItem || resettingLock) {
      return;
    }

    try {
      setResettingLock(true);
      setError(null);
      await FirestoreService.resetDeleteLockCount(selectedItem.tmdbId);
      await loadLockInfo(selectedItem.tmdbId);
      toast("Lock count reset to 0", "success");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to reset lock count";
      setError(errorMessage);
      ErrorHandler.handle(err, "Reset Lock Count");
      toast(errorMessage, "error");
    } finally {
      setResettingLock(false);
    }
  };

  /**
   * Handles syncing lock count from database
   */
  const handleSyncLock = async (): Promise<void> => {
    if (!selectedItem || syncingLock) {
      return;
    }

    try {
      setSyncingLock(true);
      setError(null);
      const syncedCount = await FirestoreService.syncDeleteLockCount(
        selectedItem.tmdbId
      );
      await loadLockInfo(selectedItem.tmdbId);
      toast(`Lock count synced to ${syncedCount}`, "success");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to sync lock count";
      setError(errorMessage);
      ErrorHandler.handle(err, "Sync Lock Count");
      toast(errorMessage, "error");
    } finally {
      setSyncingLock(false);
    }
  };

  /**
   * Handles resetting admin lock status
   */
  const handleResetAdminLock = async (): Promise<void> => {
    if (!selectedItem || resettingAdminLock) {
      return;
    }

    try {
      setResettingAdminLock(true);
      setError(null);
      await FirestoreService.updateDeleteLockAdminStatus(
        selectedItem.tmdbId,
        false
      );
      await loadLockInfo(selectedItem.tmdbId);
      toast("Admin lock reset successfully", "success");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to reset admin lock";
      setError(errorMessage);
      ErrorHandler.handle(err, "Reset Admin Lock");
      toast(errorMessage, "error");
    } finally {
      setResettingAdminLock(false);
    }
  };

  return (
    <div className="manage-item-lock-section">
      <div className="manage-item-lock-section__card">
        <h2 className="manage-item-lock-section__title">Manage Item Lock</h2>

        {error && (
          <div className="manage-item-lock-section__error" role="alert" aria-live="polite">
            <i className="fas fa-exclamation-triangle manage-item-lock-section__error-icon" aria-hidden="true" />
            <span className="manage-item-lock-section__error-text">
              {error}
            </span>
          </div>
        )}

        <div className="manage-item-lock-section__search">
          <input
            type="text"
            className="manage-item-lock-section__search-input input-primary"
            placeholder="Search by title or TMDB ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search for item"
          />
          {searchQuery.trim() !== "" && (
            <button
              type="button"
              className="manage-item-lock-section__search-clear"
              onClick={() => {
                setSearchQuery("");
                setSelectedItem(null);
                setLockInfo(null);
                setSearchResults([]);
                setError(null);
                setActiveResultIndex(-1);
              }}
              aria-label="Clear search"
              title="Clear search"
            >
              <i className="fas fa-times" aria-hidden="true" />
            </button>
          )}
        </div>

        {isSearching && (
          <div className="manage-item-lock-section__loading" role="status">
            <Spinner size="small" variant="dots" />
            <span>Searching...</span>
          </div>
        )}

        {!isSearching && searchResults.length > 0 && (
          <div
            className="manage-item-lock-section__results"
            onKeyDown={handleResultsKeyDown}
          >
            {searchResults.map((result, index) => (
              <MediaRow
                key={`${result.media_type}-${result.id}`}
                title={result.title || result.name || `TMDB ID: ${result.id}`}
                posterPath={result.poster_path}
                mediaType={
                  result.media_type === "movie" || result.media_type === "tv"
                    ? result.media_type
                    : undefined
                }
                releaseDate={result.release_date ?? result.first_air_date ?? null}
                onClick={() => {
                  void handleSelectResult(result);
                }}
                className={
                  index === activeResultIndex
                    ? "media-row--active"
                    : undefined
                }
              />
            ))}
          </div>
        )}

        {selectedItem && (
          <div className="manage-item-lock-section__selected">
            <div className="manage-item-lock-section__selected-content">
              {selectedItem.posterPath ? (
                <img
                  src={TmdbService.getImageUrl(selectedItem.posterPath)}
                  alt={selectedItem.title}
                  className="manage-item-lock-section__selected-poster"
                />
              ) : (
                <div className="manage-item-lock-section__selected-poster manage-item-lock-section__selected-poster--placeholder">
                  <i className="fas fa-image" aria-hidden="true" />
                </div>
              )}
              <div className="manage-item-lock-section__selected-info">
                <p className="manage-item-lock-section__selected-title">
                  {selectedItem.title}
                </p>
                <p className="manage-item-lock-section__selected-details">
                  <span className="manage-item-lock-section__selected-type">
                    {selectedItem.mediaType === "movie" ? "Movie" : "TV Series"}
                  </span>
                  {selectedItem.releaseDate && (
                    <>
                      {" • "}
                      <span className="manage-item-lock-section__selected-year">
                        {new Date(selectedItem.releaseDate).getFullYear()}
                      </span>
                    </>
                  )}
                  {" • "}
                  <span className="manage-item-lock-section__selected-tmdb-id">
                    TMDB ID: {selectedItem.tmdbId}
                  </span>
                </p>
              </div>
            </div>

            {loadingLock ? (
              <div className="manage-item-lock-section__lock-loading" role="status">
                <Spinner size="small" variant="dots" />
                <span>Loading lock information...</span>
              </div>
            ) : (
              <div className="manage-item-lock-section__lock-info">
                <div className="manage-item-lock-section__lock-details">
                  <div className="manage-item-lock-section__lock-detail">
                    <span className="manage-item-lock-section__lock-label">
                      Lock Count:
                    </span>
                    <span className="manage-item-lock-section__lock-value">
                      {lockInfo?.count ?? 0}
                    </span>
                  </div>
                  <div className="manage-item-lock-section__lock-detail">
                    <span className="manage-item-lock-section__lock-label">
                      Admin Locked:
                    </span>
                    <span className="manage-item-lock-section__lock-value">
                      {lockInfo?.adminLocked ? "Yes" : "No"}
                    </span>
                  </div>
                </div>
                <div className="manage-item-lock-section__actions">
                  <button
                    type="button"
                    className="manage-item-lock-section__sync-btn btn-primary"
                    onClick={() => {
                      void handleSyncLock();
                    }}
                    disabled={syncingLock}
                    title="Sync lock count from database"
                  >
                    {syncingLock ? (
                      <>
                        <Spinner size="small" variant="dots" />
                        <span>Syncing...</span>
                      </>
                    ) : (
                      <>
                        <i className="fas fa-sync" aria-hidden="true" />
                        <span>Sync Lock Count</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="manage-item-lock-section__reset-btn btn-secondary"
                    onClick={() => {
                      void handleResetLock();
                    }}
                    disabled={resettingLock || (lockInfo?.count ?? 0) === 0}
                    title="Reset lock count to 0"
                  >
                    {resettingLock ? (
                      <>
                        <Spinner size="small" variant="dots" />
                        <span>Resetting...</span>
                      </>
                    ) : (
                      <>
                        <i className="fas fa-redo" aria-hidden="true" />
                        <span>Reset Lock Count</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="manage-item-lock-section__reset-admin-btn btn-secondary"
                    onClick={() => {
                      void handleResetAdminLock();
                    }}
                    disabled={resettingAdminLock || !lockInfo?.adminLocked}
                    title="Reset admin lock status"
                  >
                    {resettingAdminLock ? (
                      <>
                        <Spinner size="small" variant="dots" />
                        <span>Resetting...</span>
                      </>
                    ) : (
                      <>
                        <i className="fas fa-unlock" aria-hidden="true" />
                        <span>Reset Admin Lock</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
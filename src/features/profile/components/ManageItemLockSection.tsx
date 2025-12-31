import { useEffect, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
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

  /**
   * Searches for items when search query changes
   */
  useEffect(() => {
    const searchItems = async () => {
      if (!searchQuery.trim()) {
        setSearchResults([]);
        setSelectedItem(null);
        setLockInfo(null);
        return;
      }

      // Check if query is a number (TMDB ID)
      const tmdbIdMatch = searchQuery.trim().match(/^\d+$/);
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
            setSelectedItem(enriched);
            setSearchResults([]);
            await loadLockInfo(tmdbId);
          } catch {
            try {
              const enriched = await TmdbService.enrichItemFromId(tmdbId, "tv");
              setSelectedItem(enriched);
              setSearchResults([]);
              await loadLockInfo(tmdbId);
            } catch {
              setError("Item not found with that TMDB ID");
              setSelectedItem(null);
              setLockInfo(null);
            }
          }
        } catch (err) {
          const errorMessage =
            err instanceof Error ? err.message : "Failed to search for item";
          setError(errorMessage);
          ErrorHandler.handle(err, "Search Item by TMDB ID");
        } finally {
          setIsSearching(false);
        }
        return;
      }

      // Search by title
      try {
        setIsSearching(true);
        setError(null);
        const response = await TmdbService.search(searchQuery.trim(), 1);
        // Filter to only movies and TV shows
        const filteredResults = response.results.filter(
          (result) =>
            result.media_type === "movie" || result.media_type === "tv"
        );
        setSearchResults(filteredResults);
        setSelectedItem(null);
        setLockInfo(null);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to search";
        setError(errorMessage);
        ErrorHandler.handle(err, "Search Items");
      } finally {
        setIsSearching(false);
      }
    };

    const timeoutId = setTimeout(() => {
      searchItems();
    }, 300); // Debounce search

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  /**
   * Loads lock information for a TMDB ID
   */
  const loadLockInfo = async (tmdbId: number) => {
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
  const handleSelectResult = async (result: TmdbMultiSearchResult) => {
    try {
      setIsSearching(true);
      setError(null);
      const enriched = await TmdbService.enrichItem(result);
      setSelectedItem(enriched);
      setSearchResults([]);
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
   * Handles resetting lock count to 0
   */
  const handleResetLock = async () => {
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
  const handleSyncLock = async () => {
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
  const handleResetAdminLock = async () => {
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
          <div className="manage-item-lock-section__error" role="alert">
            <span className="manage-item-lock-section__error-icon">⚠</span>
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
              }}
              aria-label="Clear search"
              title="Clear search"
            >
              <i className="fas fa-times" />
            </button>
          )}
        </div>

        {isSearching && (
          <div className="manage-item-lock-section__loading">
            <Spinner size="small" variant="dots" />
            <span>Searching...</span>
          </div>
        )}

        {!isSearching && searchResults.length > 0 && (
          <div className="manage-item-lock-section__results">
            {searchResults.map((result) => (
              <button
                key={`${result.media_type}-${result.id}`}
                type="button"
                className="manage-item-lock-section__result-item"
                onClick={() => handleSelectResult(result)}
              >
                {result.poster_path ? (
                  <img
                    src={TmdbService.getImageUrl(result.poster_path)}
                    alt={result.title || result.name}
                    className="manage-item-lock-section__result-poster"
                  />
                ) : (
                  <div className="manage-item-lock-section__result-poster manage-item-lock-section__result-poster--placeholder">
                    <i className="fas fa-image" />
                  </div>
                )}
                <div className="manage-item-lock-section__result-info">
                  <p className="manage-item-lock-section__result-title">
                    {result.title || result.name}
                  </p>
                  <p className="manage-item-lock-section__result-type">
                    {result.media_type === "movie" ? "Movie" : "TV Series"}
                    {result.release_date && (
                      <> • {new Date(result.release_date).getFullYear()}</>
                    )}
                  </p>
                </div>
              </button>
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
                  <i className="fas fa-image" />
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
              <div className="manage-item-lock-section__lock-loading">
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
                    onClick={handleSyncLock}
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
                        <i className="fas fa-sync" />
                        <span>Sync Lock Count</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="manage-item-lock-section__reset-btn btn-secondary"
                    onClick={handleResetLock}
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
                        <i className="fas fa-redo" />
                        <span>Reset Lock Count</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="manage-item-lock-section__reset-admin-btn btn-secondary"
                    onClick={handleResetAdminLock}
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
                        <i className="fas fa-unlock" />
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

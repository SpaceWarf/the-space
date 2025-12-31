import { useContext, useEffect, useMemo, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import { useToast } from "../../../hooks/useToast";
import { FirestoreService } from "../../../services/firestore";
import { TmdbService } from "../../../services/tmdb";
import type { ItemDeleteLock } from "../../../state/item-delete-lock";
import type { TmdbEnrichedItem } from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/admin-locked-items-section.scss";

/**
 * Admin locked items section component
 * Displays all items that are admin-locked
 */
export function AdminLockedItemsSection() {
  const { items } = useContext(DataContext);
  const toast = useToast();
  const [adminLockedLocks, setAdminLockedLocks] = useState<ItemDeleteLock[]>(
    []
  );
  const [itemDetails, setItemDetails] = useState<Map<number, TmdbEnrichedItem>>(
    new Map()
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [unlockingTmdbId, setUnlockingTmdbId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");

  /**
   * Loads all admin-locked items
   */
  useEffect(() => {
    const loadAdminLockedItems = async () => {
      try {
        setLoading(true);
        setError(null);
        const locks = await FirestoreService.getAdminLockedItems();
        setAdminLockedLocks(locks);

        // Load item details for each locked item
        const detailsMap = new Map<number, TmdbEnrichedItem>();
        for (const lock of locks) {
          try {
            // First try to get from library items
            const libraryItem = items.find(
              (item) => item.tmdbId === lock.tmdbId
            );

            if (libraryItem) {
              // Use library item data (Item extends TmdbEnrichedItem, so we can use it directly)
              detailsMap.set(lock.tmdbId, libraryItem);
            } else {
              // Fetch from TMDB - we need to determine media type
              // Try movie first, then TV
              try {
                const enriched = await TmdbService.enrichItemFromId(
                  lock.tmdbId,
                  "movie"
                );
                detailsMap.set(lock.tmdbId, enriched);
              } catch {
                // Try TV if movie fails
                try {
                  const enriched = await TmdbService.enrichItemFromId(
                    lock.tmdbId,
                    "tv"
                  );
                  detailsMap.set(lock.tmdbId, enriched);
                } catch {
                  // If both fail, skip this item
                  ErrorHandler.handle(
                    new Error(
                      `Failed to load details for TMDB ID ${lock.tmdbId}`
                    ),
                    "Load Item Details"
                  );
                }
              }
            }
          } catch (err) {
            ErrorHandler.handle(err, `Load Item Details for ${lock.tmdbId}`);
            // Continue with other items even if one fails
          }
        }

        setItemDetails(detailsMap);
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Failed to load admin-locked items";
        setError(errorMessage);
        ErrorHandler.handle(err, "Load Admin Locked Items");
      } finally {
        setLoading(false);
      }
    };

    loadAdminLockedItems();
  }, [items]);

  /**
   * Filters admin locked items based on search query
   */
  const filteredLocks = useMemo(() => {
    if (!searchQuery.trim()) {
      return adminLockedLocks;
    }

    const query = searchQuery.toLowerCase().trim();
    return adminLockedLocks.filter((lock) => {
      const itemDetail = itemDetails.get(lock.tmdbId);
      const title = itemDetail?.title?.toLowerCase() || "";
      const tmdbId = lock.tmdbId.toString();

      return title.includes(query) || tmdbId.includes(query);
    });
  }, [adminLockedLocks, itemDetails, searchQuery]);

  /**
   * Handles unlocking an item
   */
  const handleUnlock = async (tmdbId: number) => {
    if (unlockingTmdbId !== null) {
      return;
    }

    try {
      setUnlockingTmdbId(tmdbId);
      setError(null);
      await FirestoreService.updateDeleteLockAdminStatus(tmdbId, false);
      // Remove from the list
      setAdminLockedLocks((prev) =>
        prev.filter((lock) => lock.tmdbId !== tmdbId)
      );
      toast("Item unlocked successfully", "success");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to unlock item";
      setError(errorMessage);
      ErrorHandler.handle(err, "Unlock Item");
      toast(errorMessage, "error");
    } finally {
      setUnlockingTmdbId(null);
    }
  };


  if (loading) {
    return (
      <div className="admin-locked-items-section">
        <div className="admin-locked-items-section__card">
          <h2 className="admin-locked-items-section__title">
            Admin Locked Items
          </h2>
          <Spinner size="medium" text="Loading..." centered />
        </div>
      </div>
    );
  }

  return (
    <div className="admin-locked-items-section">
      <div className="admin-locked-items-section__card">
        <h2 className="admin-locked-items-section__title">
          Admin Locked Items
        </h2>

        {error && (
          <div className="admin-locked-items-section__error" role="alert">
            <span className="admin-locked-items-section__error-icon">⚠</span>
            <span className="admin-locked-items-section__error-text">
              {error}
            </span>
          </div>
        )}

        {adminLockedLocks.length > 0 && (
          <div className="admin-locked-items-section__search">
            <input
              type="text"
              className="admin-locked-items-section__search-input input-primary"
              placeholder="Search by title or TMDB ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search admin locked items"
            />
            {searchQuery.trim() !== "" && (
              <button
                type="button"
                className="admin-locked-items-section__search-clear"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                title="Clear search"
              >
                <i className="fas fa-times" />
              </button>
            )}
          </div>
        )}

        {adminLockedLocks.length === 0 ? (
          <div className="admin-locked-items-section__empty">
            <i className="fas fa-lock admin-locked-items-section__empty-icon" />
            <p className="admin-locked-items-section__empty-text">
              No admin-locked items
            </p>
            <p className="admin-locked-items-section__empty-description">
              Items that are admin-locked will appear here
            </p>
          </div>
        ) : filteredLocks.length === 0 ? (
          <div className="admin-locked-items-section__empty">
            <i className="fas fa-search admin-locked-items-section__empty-icon" />
            <p className="admin-locked-items-section__empty-text">
              No items found
            </p>
            <p className="admin-locked-items-section__empty-description">
              Try adjusting your search query
            </p>
          </div>
        ) : (
          <div className="admin-locked-items-section__list">
            {filteredLocks.map((lock) => {
              const itemDetail = itemDetails.get(lock.tmdbId);
              const isUnlocking = unlockingTmdbId === lock.tmdbId;

              return (
                <div key={lock.id} className="admin-locked-items-section__item">
                  <div className="admin-locked-items-section__item-content">
                    {itemDetail?.posterPath ? (
                      <img
                        src={TmdbService.getImageUrl(itemDetail.posterPath)}
                        alt={itemDetail.title}
                        className="admin-locked-items-section__item-poster"
                      />
                    ) : (
                      <div className="admin-locked-items-section__item-poster admin-locked-items-section__item-poster--placeholder">
                        <i className="fas fa-image" />
                      </div>
                    )}
                    <div className="admin-locked-items-section__item-info">
                      <p className="admin-locked-items-section__item-name">
                        {itemDetail?.title || `TMDB ID: ${lock.tmdbId}`}
                      </p>
                      {itemDetail && (
                        <p className="admin-locked-items-section__item-details">
                          <span className="admin-locked-items-section__item-type">
                            {itemDetail.mediaType === "movie"
                              ? "Movie"
                              : "TV Series"}
                          </span>
                          {itemDetail.releaseDate && (
                            <>
                              {" • "}
                              <span className="admin-locked-items-section__item-year">
                                {new Date(itemDetail.releaseDate).getFullYear()}
                              </span>
                            </>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="admin-locked-items-section__unlock btn-secondary"
                    onClick={() => handleUnlock(lock.tmdbId)}
                    disabled={isUnlocking}
                    title="Unlock item"
                  >
                    {isUnlocking ? (
                      <Spinner size="small" variant="dots" />
                    ) : (
                      <>
                        <i className="fas fa-unlock" />
                        <span>Unlock</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

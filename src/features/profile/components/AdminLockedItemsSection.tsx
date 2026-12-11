import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { MediaRow, MediaRowSkeleton } from "../../../components/media-row";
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
 * Number of TMDB detail fetches to run in parallel per batch.
 */
const DETAIL_BATCH_SIZE = 5;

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
  // TMDB ids whose details have already been resolved; avoids re-fetching
  // the same metadata on every items change
  const resolvedTmdbIds = useRef<Set<number>>(new Set());

  /**
   * Loads all admin-locked items and their details.
   * Library items are looked up freshly each run (cheap, in-memory); TMDB
   * details are fetched in parallel batches of DETAIL_BATCH_SIZE, skipping
   * ids resolved by an earlier run.
   */
  useEffect(() => {
    const loadAdminLockedItems = async (): Promise<void> => {
      try {
        setLoading(true);
        setError(null);
        const locks = await FirestoreService.getAdminLockedItems();
        setAdminLockedLocks(locks);

        // Library items win over cached TMDB details when present
        const detailsMap = new Map<number, TmdbEnrichedItem>();
        for (const lock of locks) {
          const libraryItem = items.find(
            (item) => item.tmdbId === lock.tmdbId
          );
          if (libraryItem) {
            detailsMap.set(lock.tmdbId, libraryItem);
          }
        }

        // Only look up TMDB details for ids not in the library and not yet resolved
        const pendingLocks = locks.filter(
          (lock) =>
            !detailsMap.has(lock.tmdbId) &&
            !resolvedTmdbIds.current.has(lock.tmdbId)
        );

        for (
          let offset = 0;
          offset < pendingLocks.length;
          offset += DETAIL_BATCH_SIZE
        ) {
          const batch = pendingLocks.slice(offset, offset + DETAIL_BATCH_SIZE);
          const resolved = await Promise.all(
            batch.map(async (lock): Promise<TmdbEnrichedItem | null> => {
              try {
                // Try movie first, then TV
                try {
                  return await TmdbService.enrichItemFromId(
                    lock.tmdbId,
                    "movie"
                  );
                } catch {
                  return await TmdbService.enrichItemFromId(lock.tmdbId, "tv");
                }
              } catch (err) {
                ErrorHandler.handle(
                  err,
                  `Load Item Details for ${lock.tmdbId}`
                );
                return null;
              }
            })
          );
          for (const enriched of resolved) {
            if (enriched) {
              detailsMap.set(enriched.tmdbId, enriched);
              resolvedTmdbIds.current.add(enriched.tmdbId);
            }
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

    void loadAdminLockedItems();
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
  const handleUnlock = async (tmdbId: number): Promise<void> => {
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
          <div className="admin-locked-items-section__list" aria-busy="true">
            <MediaRowSkeleton count={3} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-locked-items-section">
      <div className="admin-locked-items-section__card">
        <h2 className="admin-locked-items-section__title">
          Admin Locked Items
          {adminLockedLocks.length > 0 && (
            <span className="count-pill">{adminLockedLocks.length}</span>
          )}
        </h2>

        {error && (
          <div className="admin-locked-items-section__error" role="alert" aria-live="polite">
            <i className="fas fa-exclamation-triangle admin-locked-items-section__error-icon" aria-hidden="true" />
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
                <i className="fas fa-times" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {adminLockedLocks.length === 0 ? (
          <div className="admin-locked-items-section__empty">
            <i className="fas fa-lock admin-locked-items-section__empty-icon" aria-hidden="true" />
            <p className="admin-locked-items-section__empty-text">
              No admin-locked items
            </p>
            <p className="admin-locked-items-section__empty-description">
              Items that are admin-locked will appear here
            </p>
          </div>
        ) : filteredLocks.length === 0 ? (
          <div className="admin-locked-items-section__empty">
            <i className="fas fa-search admin-locked-items-section__empty-icon" aria-hidden="true" />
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
                <MediaRow
                  key={lock.id}
                  title={itemDetail?.title || `TMDB ID: ${lock.tmdbId}`}
                  posterPath={itemDetail?.posterPath ?? null}
                  mediaType={itemDetail?.mediaType}
                  releaseDate={itemDetail?.releaseDate ?? null}
                  action={
                    <button
                      type="button"
                      className="admin-locked-items-section__unlock btn-secondary"
                      onClick={() => {
                        void handleUnlock(lock.tmdbId);
                      }}
                      disabled={isUnlocking}
                      title="Unlock item"
                    >
                      {isUnlocking ? (
                        <Spinner size="small" variant="dots" />
                      ) : (
                        <>
                          <i className="fas fa-unlock" aria-hidden="true" />
                          <span>Unlock</span>
                        </>
                      )}
                    </button>
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
import { useMemo } from "react";
import { MediaTile } from "../../../components/media-tile";
import { ITEM_STATUS } from "../../../constants";
import { useLibraryItems } from "../../../features/library/hooks/useLibraryItems";
import "../styles/recently-watched-section.scss";

/**
 * Recently watched section component
 * Displays recently watched items sorted by most recent watch date
 * (watchedAt, falling back to updatedAt for unmigrated items)
 */
export function RecentlyWatchedSection() {
  const { items } = useLibraryItems();

  /**
   * Gets recently watched items, sorted by most recent watch date
   */
  const recentlyWatched = useMemo(() => {
    return [...items]
      .filter((item) => item.status === ITEM_STATUS.WATCHED)
      .sort((a, b) => {
        const aDate = (a.watchedAt ?? a.updatedAt)?.getTime() ?? 0;
        const bDate = (b.watchedAt ?? b.updatedAt)?.getTime() ?? 0;
        return bDate - aDate;
      })
      .slice(0, 7); // Limit to 7 most recent
  }, [items]);

  return (
    <div className="recently-watched-section">
      <div className="recently-watched-section__card">
        <h2 className="recently-watched-section__title">Recently Watched</h2>

        {recentlyWatched.length === 0 ? (
          <div className="recently-watched-section__empty">
            <i className="fas fa-check-circle recently-watched-section__empty-icon" />
            <p className="recently-watched-section__empty-text">
              No watched items yet
            </p>
            <p className="recently-watched-section__empty-description">
              Items you mark as watched will appear here
            </p>
          </div>
        ) : (
          <div className="recently-watched-section__grid">
            {recentlyWatched.map((item) => (
              <MediaTile
                key={item.id}
                item={item}
                className="media-tile--static"
                showRating={false}
                showMeta={false}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

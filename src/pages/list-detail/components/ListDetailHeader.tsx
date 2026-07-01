import { useMemo } from "react";
import { useNavigate } from "react-router";
import { ProgressRing } from "../../../components/progress-ring";
import { ITEM_STATUS } from "../../../constants";
import { UI_CONSTANTS } from "../../../constants/ui";
import { useLibraryItems } from "../../../features/library";
import { TmdbService } from "../../../services/tmdb";
import type { List } from "../../../state/list";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";

type ListDetailHeaderProps = {
  list: List;
  linkedRanking: Ranking | null;
  onEdit?: () => void;
  onAddItem?: () => void;
  onDelete?: () => void;
  onShare?: () => void;
  onRemoveShared?: () => void;
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * ListDetailHeader component
 * Renders a compact hero (blurred backdrop, eyebrow, title, completion ring,
 * stat chips) alongside the collection's action buttons.
 */
export function ListDetailHeader({
  list,
  linkedRanking,
  onEdit,
  onAddItem,
  onDelete,
  onShare,
  onRemoveShared,
  isShared = false,
  sharedBy = null,
  shareCount = 0,
}: ListDetailHeaderProps) {
  const navigate = useNavigate();
  const { items } = useLibraryItems();

  /**
   * Gets user initials for display
   */
  const getUserInitials = (user: User | null): string => {
    if (!user?.name) {
      return "U";
    }
    const name = user.name.trim();
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const isOwned = !isShared;

  /**
   * Library items that belong to this collection (matched by TMDB id).
   */
  const listItems = useMemo(() => {
    const listTmdbIds = new Set(list.items.map((item) => item.tmdbId));
    return items.filter((item) => listTmdbIds.has(item.tmdbId));
  }, [items, list.items]);

  /**
   * Watch-state statistics for the collection header.
   */
  const stats = useMemo(() => {
    const watched = listItems.filter(
      (item) => item.status === ITEM_STATUS.WATCHED
    ).length;
    const watching = listItems.filter(
      (item) => item.status === ITEM_STATUS.WATCHING
    ).length;
    const completionPercentage =
      list.items.length > 0
        ? Math.round((watched / list.items.length) * 100)
        : 0;
    return {
      total: list.items.length,
      watched,
      watching,
      completionPercentage,
    };
  }, [listItems, list.items.length]);

  /**
   * Blurred backdrop URL derived from the first available poster.
   */
  const backdropUrl = useMemo(() => {
    const firstWithPoster = list.items.find(
      (item) => item.posterPath != null && item.posterPath.trim() !== ""
    );
    return firstWithPoster
      ? TmdbService.getImageUrl(firstWithPoster.posterPath)
      : "";
  }, [list.items]);

  return (
    <div className="list-detail__hero">
      {backdropUrl ? (
        <div
          className="list-detail__hero-backdrop"
          style={{ backgroundImage: `url(${backdropUrl})` }}
          aria-hidden="true"
        />
      ) : null}
      <div className="list-detail__hero-scrim" aria-hidden="true" />

      <div className="list-detail__hero-top">
        <button
          type="button"
          className="list-detail__back-button"
          onClick={() => navigate("/collections")}
          aria-label="Back to collections"
          title="Back to collections"
        >
          <i className="fas fa-arrow-left" aria-hidden="true" />
        </button>

        <div className="list-detail__header-actions">
          {isOwned && onAddItem && (
            <button
              type="button"
              className="list-detail__add-button"
              onClick={onAddItem}
              aria-label="Add item to collection"
            >
              <i className="fas fa-plus" aria-hidden="true" />
              <span>Add Item</span>
            </button>
          )}
          {linkedRanking && !isShared && (
            <button
              type="button"
              className="list-detail__ranking-button"
              onClick={() => navigate(`/rankings/${linkedRanking.id}`)}
              aria-label="View linked ranking"
            >
              <i className="fas fa-ranking-star" aria-hidden="true" />
              <span>View Ranking</span>
            </button>
          )}
          {isOwned && onShare && (
            <button
              type="button"
              className="list-detail__share-button"
              onClick={onShare}
              aria-label="Share collection"
            >
              <i className="fas fa-share" aria-hidden="true" />
              <span>Share</span>
              {shareCount > 0 && (
                <span
                  className="list-detail__share-badge"
                  aria-label={`Shared with ${shareCount} user${
                    shareCount !== 1 ? "s" : ""
                  }`}
                >
                  {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                    ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                    : shareCount}
                </span>
              )}
            </button>
          )}
          {isOwned && onDelete && (
            <button
              type="button"
              className="list-detail__delete-button"
              onClick={onDelete}
              aria-label="Delete collection"
            >
              <i className="fas fa-trash" aria-hidden="true" />
              <span>Delete</span>
            </button>
          )}
          {isShared && onRemoveShared && (
            <button
              type="button"
              className="list-detail__remove-button"
              onClick={onRemoveShared}
              aria-label="Remove from collections"
            >
              <i className="fas fa-times" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      <div className="list-detail__hero-body">
        <div className="list-detail__hero-info">
          <div className="list-detail__eyebrow">
            {list.pinned && (
              <i className="fas fa-thumbtack" aria-hidden="true" />
            )}
            <span>Collection</span>
          </div>
          <h1 className="list-detail__title">
            {list.name}
            {isShared && sharedBy && (
              <div
                className="list-detail__shared-badge"
                title={`Shared by ${sharedBy.name}`}
              >
                {getUserInitials(sharedBy)}
              </div>
            )}
            {isOwned && onEdit && (
              <button
                type="button"
                className="list-detail__edit-button"
                onClick={onEdit}
                aria-label="Edit collection name"
                title="Edit collection name"
              >
                <i className="fas fa-pen" aria-hidden="true" />
              </button>
            )}
          </h1>
        </div>

        {stats.total > 0 && (
          <div className="list-detail__hero-meta">
            <ProgressRing progress={stats.completionPercentage} label="watched" />
            <div className="list-detail__hero-stats">
              <span className="list-detail__hero-stat">
                <i className="fas fa-film" aria-hidden="true" />
                {stats.total} {stats.total === 1 ? "title" : "titles"}
              </span>
              {stats.watched > 0 && (
                <span className="list-detail__hero-stat list-detail__hero-stat--watched">
                  <i className="fas fa-check" aria-hidden="true" />
                  {stats.watched} watched
                </span>
              )}
              {stats.watching > 0 && (
                <span className="list-detail__hero-stat list-detail__hero-stat--watching">
                  <i className="fas fa-play" aria-hidden="true" />
                  {stats.watching} watching
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useMemo } from "react";
import { useNavigate } from "react-router";
import { DetailHero } from "../../../components/detail-hero";
import { ExportMenu, printAction } from "../../../components/export-csv";
import { ProgressRing } from "../../../components/progress-ring";
import { ITEM_STATUS } from "../../../constants";
import { UI_CONSTANTS } from "../../../constants/ui";
import { useLibraryItems } from "../../../features/library";
import { TmdbService } from "../../../services/tmdb";
import type { List } from "../../../state/list";
import { listItemMatchesItem } from "../../../state/list";
import type { User } from "../../../state/user";
import { getUserInitials } from "../../../utils/userInitials";

type ListDetailHeaderProps = {
  list: List;
  onEdit?: () => void;
  onAddItem?: () => void;
  onDelete?: () => void;
  onShare?: () => void;
  onRemoveShared?: () => void;
  onExport?: () => void;
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * ListDetailHeader component
 * Collection-specific configuration of the shared DetailHero: completion ring,
 * watch-status chips, and collection actions.
 */
export function ListDetailHeader({
  list,
  onEdit,
  onAddItem,
  onDelete,
  onShare,
  onRemoveShared,
  onExport,
  isShared = false,
  sharedBy = null,
  shareCount = 0,
}: ListDetailHeaderProps) {
  const navigate = useNavigate();
  const { items } = useLibraryItems();

  const isOwned = !isShared;

  /**
   * Library items that belong to this collection. Counted per collection entry
   * by full identity (tmdbId, plus seasonNumber for TV) so a collection
   * containing season 1 of a show doesn't pull in every season of that show.
   */
  const listItems = useMemo(() => {
    return items.filter((item) =>
      list.items.some((entry) => listItemMatchesItem(entry, item))
    );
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

  const actions = (
    <>
      {isOwned && onAddItem && (
        <button
          type="button"
          className="detail-hero__action detail-hero__action--primary"
          onClick={onAddItem}
          aria-label="Add item to collection"
        >
          <i className="fas fa-plus" aria-hidden="true" />
          <span>Add Item</span>
        </button>
      )}
      {isOwned && onShare && (
        <button
          type="button"
          className="detail-hero__action"
          onClick={onShare}
          aria-label="Share collection"
        >
          <i className="fas fa-share" aria-hidden="true" />
          <span>Share</span>
          {shareCount > 0 && (
            <span
              className="detail-hero__action-badge"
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
      {onExport && (
        <ExportMenu
          triggerClassName="detail-hero__action"
          ariaLabel="Export collection"
          items={[
            {
              id: "csv",
              icon: "fas fa-download",
              label: "Export CSV",
              onClick: onExport,
            },
            printAction(),
          ]}
        />
      )}
      {isOwned && onDelete && (
        <button
          type="button"
          className="detail-hero__action detail-hero__action--danger"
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
          className="detail-hero__action detail-hero__action--danger"
          onClick={onRemoveShared}
          aria-label="Remove from collections"
        >
          <i className="fas fa-times" aria-hidden="true" />
          <span>Remove</span>
        </button>
      )}
    </>
  );

  const meta =
    stats.total > 0 ? (
      <>
        <ProgressRing
          progress={stats.completionPercentage}
          label="watched"
          size={48}
          stroke={5}
        />
        <div className="detail-hero__stats">
          <span className="detail-hero__stat">
            <i className="fas fa-list" aria-hidden="true" />
            {stats.total} {stats.total === 1 ? "title" : "titles"}
          </span>
          {stats.watched > 0 && (
            <span className="detail-hero__stat detail-hero__stat--watched">
              <i className="fas fa-check" aria-hidden="true" />
              {stats.watched} watched
            </span>
          )}
          {stats.watching > 0 && (
            <span className="detail-hero__stat detail-hero__stat--watching">
              <i className="fas fa-play" aria-hidden="true" />
              {stats.watching} watching
            </span>
          )}
        </div>
      </>
    ) : undefined;

  return (
    <DetailHero
      eyebrow="Collection"
      title={list.name}
      subtitle={list.description}
      backdropUrl={backdropUrl}
      pinned={list.pinned}
      backLabel="Back to collections"
      onBack={() => navigate("/collections")}
      onEdit={isOwned ? onEdit : undefined}
      editLabel="Edit collection name"
      sharedByInitials={isShared && sharedBy ? getUserInitials(sharedBy) : null}
      sharedByLabel={sharedBy ? `Shared by ${sharedBy.name}` : undefined}
      actions={actions}
      meta={meta}
    />
  );
}

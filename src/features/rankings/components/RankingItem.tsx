import React, { useCallback, useState } from "react";
import { MediaTile } from "../../../components/media-tile";
import { useToast } from "../../../hooks";
import type { DisplayItem } from "../../../state/mediaDisplay";
import "../styles/ranking-item.scss";

type RankingItemProps = {
  /** The item to display */
  item: DisplayItem;
  /** Handler for item deletion */
  onDelete?: (itemId: string) => void;
  /** Optional rank number to display */
  rank?: number;
  /** Whether this is a shared ranking (view-only) */
  isShared?: boolean;
  /** Handler for adding item to library (for items not in library) */
  onAddToLibrary?: (
    tmdbId: number,
    mediaType: "movie" | "tv",
    seasonNumber?: number
  ) => Promise<void>;
  /** Moves this item up one position (omit/undefined disables the control) */
  onMoveUp?: () => void;
  /** Moves this item down one position (omit/undefined disables the control) */
  onMoveDown?: () => void;
};

/**
 * RankingItem component
 * A ranking-specific tile: composes the shared MediaTile shell with a rank
 * badge, a remove-from-ranking action, hover-revealed move up/down controls
 * on each side of the poster, and an optional add-to-library action.
 */
const RankingItemComponent = function RankingItem({
  item,
  onDelete,
  rank,
  onAddToLibrary,
  onMoveUp,
  onMoveDown,
}: RankingItemProps) {
  const toast = useToast();
  const [isAddingToLibrary, setIsAddingToLibrary] = useState(false);

  /**
   * Handles delete button click
   */
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete(item.id);
    }
  };

  /**
   * Handles add to library button click
   */
  const handleAddToLibraryClick = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!onAddToLibrary) {
        return;
      }
      try {
        setIsAddingToLibrary(true);
        await onAddToLibrary(item.tmdbId, item.mediaType, item.seasonNumber);
        toast("Item added to library", "success");
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Failed to add item to library";
        toast(errorMessage, "error");
      } finally {
        setIsAddingToLibrary(false);
      }
    },
    [onAddToLibrary, item.tmdbId, item.mediaType, item.seasonNumber, toast]
  );

  const deleteOverlay = onDelete ? (
    <button
      type="button"
      className="media-tile__delete"
      onClick={handleDelete}
      aria-label={`Delete ${item.title} from ranking`}
      title="Remove from ranking"
    >
      <i className="fas fa-trash" aria-hidden="true" />
    </button>
  ) : undefined;

  const isReorderable = Boolean(onMoveUp || onMoveDown);

  // The reorder controls are an on-hover overlay on the poster (one button on
  // each side at mid height), mirroring the watch-status actions pattern.
  const reorderControls = isReorderable ? (
    <div className="ranking-item__reorder" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="ranking-item__reorder-btn"
        onClick={onMoveUp}
        disabled={!onMoveUp}
        aria-label={`Move ${item.title} up`}
        title="Move up"
      >
        <i className="fas fa-chevron-left" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="ranking-item__reorder-btn"
        onClick={onMoveDown}
        disabled={!onMoveDown}
        aria-label={`Move ${item.title} down`}
        title="Move down"
      >
        <i className="fas fa-chevron-right" aria-hidden="true" />
      </button>
    </div>
  ) : null;

  const addToLibraryControl =
    onAddToLibrary && !onDelete ? (
      <div className="item-actions" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="item-actions__button btn-secondary"
          onClick={handleAddToLibraryClick}
          disabled={isAddingToLibrary}
          aria-label="Add to library"
        >
          {isAddingToLibrary ? (
            <>
              <i className="fas fa-spinner fa-spin" aria-hidden="true" />
              <span>Adding...</span>
            </>
          ) : (
            <>
              <i className="fas fa-plus" aria-hidden="true" />
              <span>Add to Library</span>
            </>
          )}
        </button>
      </div>
    ) : null;

  const posterOverlay =
    deleteOverlay || reorderControls ? (
      <>
        {deleteOverlay}
        {reorderControls}
      </>
    ) : undefined;

  const footer = addToLibraryControl ? addToLibraryControl : undefined;

  return (
    <MediaTile
      item={item}
      className="media-tile--static ranking-item__tile"
      rankBadge={rank}
      posterOverlay={posterOverlay}
      footer={footer}
    />
  );
};

/**
 * Memoized RankingItem component to prevent unnecessary re-renders
 */
export const RankingItem = React.memo(RankingItemComponent);

import React, { useCallback, useState } from "react";
import { MediaTile } from "../../../components/media-tile";
import { useToast } from "../../../hooks";
import type { DisplayItem } from "../../../state/mediaDisplay";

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
};

/**
 * RankingItem component
 * A ranking-specific tile: composes the shared MediaTile shell with a rank
 * badge, a remove-from-ranking action, and an optional add-to-library action.
 */
const RankingItemComponent = function RankingItem({
  item,
  onDelete,
  rank,
  onAddToLibrary,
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

  const posterOverlay = onDelete ? (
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

  const footer =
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
    ) : undefined;

  return (
    <MediaTile
      item={item}
      className="media-tile--static"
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

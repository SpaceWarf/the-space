import React, { useCallback, useState } from "react";
import { useToast } from "../../../hooks";
import { TmdbService } from "../../../services/tmdb";
import type { Item } from "../../../state/item";
import "../styles/ranking-item.scss";

type DisplayItem = Pick<
  Item,
  | "id"
  | "tmdbId"
  | "title"
  | "posterPath"
  | "mediaType"
  | "releaseDate"
  | "runtime"
  | "episodeRunTime"
  | "genres"
  | "status"
> &
  Partial<Pick<Item, "voteAverage">>;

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
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv") => Promise<void>;
};

/**
 * RankingItem component
 * Visual representation of an item in a ranking with metadata
 * Displays poster, metadata, and allows deletion (no navigation or download)
 */
const RankingItemComponent = function RankingItem({
  item,
  onDelete,
  rank,
  isShared = false,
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
        await onAddToLibrary(item.tmdbId, item.mediaType);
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
    [onAddToLibrary, item.tmdbId, item.mediaType, toast]
  );

  /**
   * Formats runtime for display
   */
  const formatRuntime = (): string => {
    if (item.mediaType === "movie" && item.runtime) {
      const hours = Math.floor(item.runtime / 60);
      const minutes = item.runtime % 60;
      if (hours > 0) {
        return `${hours}h ${minutes}m`;
      }
      return `${minutes}m`;
    }
    if (
      item.mediaType === "tv" &&
      item.episodeRunTime &&
      item.episodeRunTime.length > 0
    ) {
      const avgRuntime = item.episodeRunTime[0];
      return `${avgRuntime}m`;
    }
    return "N/A";
  };

  /**
   * Formats release date for display
   */
  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) {
      return "N/A";
    }
    try {
      const date = new Date(dateString);
      return date.getFullYear().toString();
    } catch {
      return "N/A";
    }
  };

  const posterUrl = item.posterPath
    ? TmdbService.getImageUrl(item.posterPath)
    : null;

  return (
    <div className={`ranking-item ${isShared ? "ranking-item--shared" : ""}`}>
      {rank !== undefined && <div className="ranking-item__rank">{rank}</div>}
      <div className="ranking-item__poster-container">
        {posterUrl ? (
          <img
            src={posterUrl}
            alt={item.title}
            className="ranking-item__poster"
            loading="lazy"
          />
        ) : (
          <div className="ranking-item__placeholder">
            <span className="ranking-item__placeholder-text">No Poster</span>
          </div>
        )}
        {item.voteAverage && item.voteAverage > 0 && (
          <div className="ranking-item__rating">
            <span className="ranking-item__rating-value">
              {item.voteAverage.toFixed(1)}
            </span>
            <i className="fas fa-star" />
          </div>
        )}
        {onDelete && (
          <button
            type="button"
            className="ranking-item__delete"
            onClick={handleDelete}
            aria-label={`Delete ${item.title} from ranking`}
            title="Remove from ranking"
          >
            <i className="fas fa-trash" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="ranking-item__info">
        <h3 className="ranking-item__title" title={item.title}>
          {item.title}
        </h3>
        <div className="ranking-item__metadata">
          <span className="ranking-item__type">
            {item.mediaType === "movie" ? "Movie" : "TV Series"}
          </span>
          <span className="ranking-item__separator" aria-hidden="true">
            •
          </span>
          <span className="ranking-item__year">
            {formatDate(item.releaseDate)}
          </span>
          {item.mediaType === "movie" && (
            <>
              <span className="ranking-item__separator" aria-hidden="true">
                •
              </span>
              <span className="ranking-item__runtime">{formatRuntime()}</span>
            </>
          )}
        </div>
        {item.genres && item.genres.length > 0 && (
          <div className="ranking-item__genres">
            {item.genres.slice(0, 2).map((genre) => (
              <span key={genre.id} className="ranking-item__genre">
                {genre.name}
              </span>
            ))}
          </div>
        )}
        {onAddToLibrary && !onDelete && (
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
        )}
      </div>
    </div>
  );
};

/**
 * Memoized RankingItem component to prevent unnecessary re-renders
 */
export const RankingItem = React.memo(RankingItemComponent);

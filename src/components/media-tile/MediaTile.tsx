import React, { type KeyboardEvent, type ReactNode, useMemo } from "react";
import { ITEM_STATUS } from "../../constants";
import { TmdbService } from "../../services/tmdb";
import type { DisplayItem } from "../../state/mediaDisplay";
import "./media-tile.scss";

/**
 * Props for the MediaTile presentational shell.
 */
type MediaTileProps = {
  /** The item to display (a library item or a metadata-derived display item) */
  item: DisplayItem;
  /** Optional click handler; when set the tile is keyboard-activatable */
  onClick?: () => void;
  /** Extra class names/modifiers applied to the root element */
  className?: string;
  /** Optional rank number rendered as a badge in the top-left corner */
  rankBadge?: number;
  /** Whether to render the season/rating badge cluster (default: true) */
  showRating?: boolean;
  /** Whether to render up to two genre chips (default: false) */
  showGenres?: boolean;
  /** Whether to include runtime in the metadata row for movies (default: false) */
  showRuntime?: boolean;
  /** Dim the tile (e.g. for watched items) */
  dimmed?: boolean;
  /** Absolutely-positioned overlay nodes rendered inside the poster container */
  posterOverlay?: ReactNode;
  /** Content rendered in the info area beneath the metadata (actions, etc.) */
  footer?: ReactNode;
};

/**
 * MediaTile component
 * Shared presentational shell for a movie/TV poster tile: poster image (or
 * placeholder), optional rank badge, season/rating badges, title, metadata,
 * optional genres, and slots for consumer-provided overlays and footer.
 */
const MediaTileComponent = function MediaTile({
  item,
  onClick,
  className = "",
  rankBadge,
  showRating = true,
  showGenres = false,
  showRuntime = false,
  dimmed = false,
  posterOverlay,
  footer,
}: MediaTileProps) {
  /**
   * Poster image URL, or empty string when the item has no poster.
   */
  const posterUrl = useMemo(
    () => TmdbService.getImageUrl(item.posterPath),
    [item.posterPath]
  );
  const hasPoster = Boolean(item.posterPath);

  /**
   * Release year, or "N/A" when unavailable.
   */
  const formattedYear = useMemo((): string => {
    if (!item.releaseDate) {
      return "N/A";
    }
    try {
      return new Date(item.releaseDate).getFullYear().toString();
    } catch {
      return "N/A";
    }
  }, [item.releaseDate]);

  /**
   * Human-readable runtime, or null when unavailable/not applicable.
   */
  const formattedRuntime = useMemo((): string | null => {
    if (item.mediaType === "movie" && item.runtime) {
      const hours = Math.floor(item.runtime / 60);
      const minutes = item.runtime % 60;
      return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
    }
    if (
      item.mediaType === "tv" &&
      item.episodeRunTime &&
      item.episodeRunTime.length > 0
    ) {
      return `${item.episodeRunTime[0]}m`;
    }
    return null;
  }, [item.mediaType, item.runtime, item.episodeRunTime]);

  const isDimmed = dimmed || item.status === ITEM_STATUS.WATCHED;

  /**
   * Handles keyboard activation when the tile is interactive.
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!onClick) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick();
    }
  };

  const rootClassName = [
    "media-tile",
    isDimmed ? "media-tile--dimmed" : "",
    className,
  ]
    .filter((token) => token !== "")
    .join(" ");

  return (
    <div
      className={rootClassName}
      onClick={onClick}
      {...(onClick
        ? { role: "button", tabIndex: 0, onKeyDown: handleKeyDown }
        : {})}
    >
      <div className="media-tile__poster">
        {hasPoster ? (
          <img
            src={posterUrl}
            alt={item.title}
            className="media-tile__image"
            loading="lazy"
          />
        ) : (
          <div className="media-tile__placeholder">
            <span className="media-tile__placeholder-text">No Poster</span>
          </div>
        )}

        {rankBadge !== undefined && (
          <div className="media-tile__rank">{rankBadge}</div>
        )}

        {posterOverlay}

        {showRating && (
          <div className="media-tile__badges">
            {item.mediaType === "tv" && item.seasonNumber !== undefined && (
              <span className="media-tile__season-badge">
                S{item.seasonNumber}
              </span>
            )}
            {item.voteAverage != null && item.voteAverage > 0 && (
              <div className="media-tile__rating">
                <span className="media-tile__rating-value">
                  {item.voteAverage.toFixed(1)}
                </span>
                <i className="fas fa-star" aria-hidden="true" />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="media-tile__info">
        <h3 className="media-tile__title" title={item.title}>
          {item.title}
        </h3>
        <div className="media-tile__meta">
          <span className="media-tile__type">
            {item.mediaType === "movie" ? "Movie" : "TV Series"}
          </span>
          <span className="media-tile__separator" aria-hidden="true">
            •
          </span>
          <span className="media-tile__year">{formattedYear}</span>
          {showRuntime && item.mediaType === "movie" && formattedRuntime && (
            <>
              <span className="media-tile__separator" aria-hidden="true">
                •
              </span>
              <span className="media-tile__runtime">{formattedRuntime}</span>
            </>
          )}
        </div>
        {showGenres && item.genres && item.genres.length > 0 && (
          <div className="media-tile__genres">
            {item.genres.slice(0, 2).map((genre) => (
              <span key={genre.id} className="media-tile__genre">
                {genre.name}
              </span>
            ))}
          </div>
        )}
        {footer}
      </div>
    </div>
  );
};

/**
 * Memoized MediaTile to avoid unnecessary re-renders.
 */
export const MediaTile = React.memo(MediaTileComponent);

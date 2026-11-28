import React, { type KeyboardEvent, type ReactNode, useMemo } from "react";
import { ITEM_STATUS } from "../../constants";
import { TmdbService } from "../../services/tmdb";
import type { DisplayItem } from "../../state/mediaDisplay";
import { useImageState } from "../../utils/imageCache";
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
  /** Whether to render the rating value in the scrim (default: true) */
  showRating?: boolean;
  /** Whether to render the metadata row beneath the title (default: true) */
  showMeta?: boolean;
  /** Whether to include runtime in the metadata row for movies (default: false) */
  showRuntime?: boolean;
  /** Dim the tile (e.g. for watched items) */
  dimmed?: boolean;
  /** Absolutely-positioned overlay nodes rendered inside the poster container */
  posterOverlay?: ReactNode;
  /** Content rendered in a persistent strip beneath the poster (actions, etc.) */
  footer?: ReactNode;
};

/**
 * MediaTile component
 * Shared, image-forward presentational shell for a movie/TV poster tile: the
 * poster fills the card, with the title and metadata overlaid on a bottom
 * gradient scrim, optional rank/season/rating badges, a slot for consumer
 * overlays (download/play/menu), and an optional persistent footer strip.
 */
const MediaTileComponent = function MediaTile({
  item,
  onClick,
  className = "",
  rankBadge,
  showRating = true,
  showMeta = true,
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
  const imageState = useImageState(hasPoster ? posterUrl : undefined);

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

  const showRatingValue =
    showRating && item.voteAverage != null && item.voteAverage > 0;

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
          <>
            <div
              className={`media-tile__placeholder media-tile__placeholder--${imageState}`}
            />
            <img
              src={posterUrl}
              alt={item.title}
              className={`media-tile__image media-tile__image--${imageState}`}
              loading="lazy"
            />
          </>
        ) : (
          <div className="media-tile__placeholder media-tile__placeholder--missing">
            <span className="media-tile__placeholder-text">{item.title}</span>
          </div>
        )}

        <div className="media-tile__scrim">
          <h3 className="media-tile__title" title={item.title}>
            {item.title}
          </h3>
          {showMeta && (
            <div className="media-tile__meta">
              {item.mediaType === "tv" && item.seasonNumber !== undefined && (
                <span className="media-tile__season">S{item.seasonNumber}</span>
              )}
              <span className="media-tile__type">
                {item.mediaType === "movie" ? "Movie" : "TV"}
              </span>
              <span className="media-tile__separator" aria-hidden="true">
                ·
              </span>
              <span className="media-tile__year">{formattedYear}</span>
              {showRuntime && item.mediaType === "movie" && formattedRuntime && (
                <>
                  <span className="media-tile__separator" aria-hidden="true">
                    ·
                  </span>
                  <span className="media-tile__runtime">
                    {formattedRuntime}
                  </span>
                </>
              )}
              {showRatingValue && (
                <span className="media-tile__rating">
                  <i className="fas fa-star" aria-hidden="true" />
                  {item.voteAverage?.toFixed(1)}
                </span>
              )}
            </div>
          )}
        </div>

        {rankBadge !== undefined && (
          <div className="media-tile__rank">{rankBadge}</div>
        )}

        {posterOverlay}
      </div>

      {footer && <div className="media-tile__footer">{footer}</div>}
    </div>
  );
};

/**
 * Memoized MediaTile to avoid unnecessary re-renders.
 */
export const MediaTile = React.memo(MediaTileComponent);

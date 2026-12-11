import type { ReactNode } from "react";
import { TmdbService } from "../../services/tmdb";
import { Skeleton } from "../skeleton/Skeleton";
import "./media-row.scss";

/**
 * MediaRow component props
 */
type MediaRowProps = {
  /** Display title (falls back to the TMDB ID label when empty) */
  title: string;
  /** TMDB poster path; null renders a placeholder */
  posterPath: string | null;
  /** Media type; undefined hides the type line */
  mediaType?: "movie" | "tv";
  /** Release date; the year is derived from it */
  releaseDate?: string | null;
  /** Click handler; when set the row renders as a button */
  onClick?: () => void;
  /** Optional trailing action content */
  action?: ReactNode;
  /** Additional CSS class names for the row */
  className?: string;
};

/**
 * Derives the human-readable media type label.
 */
function typeLabel(mediaType: "movie" | "tv" | undefined): string | null {
  if (!mediaType) {
    return null;
  }
  return mediaType === "movie" ? "Movie" : "TV Series";
}

/**
 * Derives the release year from a date string, or null when unavailable.
 */
function releaseYear(releaseDate: string | null | undefined): string | null {
  if (!releaseDate) {
    return null;
  }
  const year = new Date(releaseDate).getFullYear();
  return Number.isNaN(year) ? null : String(year);
}

/**
 * MediaRow component
 * Shared row anatomy for media lists: poster thumbnail with placeholder
 * fallback, title, type • year metadata, and an optional trailing action.
 * Used by the profile's Admin tab item tools.
 */
export function MediaRow({
  title,
  posterPath,
  mediaType,
  releaseDate,
  onClick,
  action,
  className = "",
}: MediaRowProps) {
  const type = typeLabel(mediaType);
  const year = releaseYear(releaseDate);
  const hasMeta = type !== null || year !== null;

  const rowContent = (
    <>
      {posterPath ? (
        <img
          src={TmdbService.getImageUrl(posterPath)}
          alt={title}
          className="media-row__poster"
          loading="lazy"
        />
      ) : (
        <div className="media-row__poster media-row__poster--placeholder" aria-hidden="true">
          <i className="fas fa-image" />
        </div>
      )}
      <div className="media-row__info">
        <p className="media-row__title" title={title}>
          {title}
        </p>
        {hasMeta && (
          <p className="media-row__meta">
            {type && <span className="media-row__type">{type}</span>}
            {type !== null && year !== null && (
              <span aria-hidden="true"> • </span>
            )}
            {year !== null && <span className="media-row__year">{year}</span>}
          </p>
        )}
      </div>
      {action && <div className="media-row__action">{action}</div>}
    </>
  );

  const rootClassName = `media-row${className ? ` ${className}` : ""}`;

  if (onClick) {
    return (
      <button
        type="button"
        className={`${rootClassName} media-row--button`}
        onClick={onClick}
      >
        {rowContent}
      </button>
    );
  }

  return <div className={rootClassName}>{rowContent}</div>;
}

/**
 * MediaRowSkeleton component props
 */
type MediaRowSkeletonProps = {
  /** Number of placeholder rows to render */
  count?: number;
};

/**
 * MediaRowSkeleton component
 * Placeholder list that mimics the MediaRow anatomy while media loads.
 */
export function MediaRowSkeleton({ count = 3 }: MediaRowSkeletonProps) {
  const rows = Array.from({ length: count }, (_unused, index) => (
    <div className="media-row-skeleton" key={index} aria-hidden="true">
      <Skeleton width="50px" height="75px" shape="rect" />
      <div className="media-row-skeleton__lines">
        <Skeleton width="60%" height="16px" shape="text" />
        <Skeleton width="35%" height="12px" shape="text" />
      </div>
    </div>
  ));

  return <div className="media-row-skeleton-list">{rows}</div>;
}
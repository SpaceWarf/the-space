import { useNavigate } from "react-router";
import type { Item, ItemStatus } from "../../state/item";
import { TmdbService } from "../../services/tmdb";
import { ItemActions } from "../../features/library/components/ItemActions";
import "./poster.scss";

/**
 * Poster component props
 */
type PosterProps = {
  /** The item to display */
  item: Item;
  /** Click handler (overrides default navigation) */
  onClick?: () => void;
  /** Handler for status change */
  onStatusChange?: (itemId: string, newStatus: ItemStatus) => void;
  /** Handler for item deletion */
  onDelete?: (itemId: string) => void;
};

/**
 * Poster component
 * Displays a movie or TV series poster with metadata
 */
export function Poster({ item, onClick, onStatusChange, onDelete }: PosterProps) {
  const navigate = useNavigate();

  /**
   * Handles click to navigate to item detail page
   */
  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      navigate(`/library/${item.tmdbId}`);
    }
  };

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
    if (item.mediaType === "tv" && item.episodeRunTime && item.episodeRunTime.length > 0) {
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

  const posterUrl = TmdbService.getImageUrl(item.posterPath);
  const hasPoster = Boolean(item.posterPath);

  /**
   * Handles delete button click
   */
  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete(item.id);
    }
  };

  return (
    <div
      className={`poster ${item.status === "watched" ? "poster--watched" : ""}`}
      onClick={handleClick}
      role="button"
      tabIndex={0}
    >
      <div className="poster__image-container">
        {hasPoster ? (
          <img
            src={posterUrl}
            alt={item.title}
            className="poster__image"
            loading="lazy"
          />
        ) : (
          <div className="poster__placeholder">
            <span className="poster__placeholder-text">No Poster</span>
          </div>
        )}
        {onDelete && (
          <button
            type="button"
            className="poster__delete"
            onClick={handleDeleteClick}
            aria-label="Delete item"
            title="Delete item"
          >
            <i className="fas fa-trash" />
          </button>
        )}
        {item.voteAverage && item.voteAverage > 0 && (
          <div className="poster__rating">
            <span className="poster__rating-value">
              {item.voteAverage.toFixed(1)}
            </span>
            <i className="fas fa-star" />
          </div>
        )}
      </div>
      <div className="poster__info">
        <h3 className="poster__title" title={item.title}>
          {item.title}
        </h3>
        <div className="poster__metadata">
          <span className="poster__type">
            {item.mediaType === "movie" ? "Movie" : "TV Series"}
          </span>
          <span className="poster__separator">•</span>
          <span className="poster__year">{formatDate(item.releaseDate)}</span>
          <span className="poster__separator">•</span>
          <span className="poster__runtime">{formatRuntime()}</span>
        </div>
        {item.genres && item.genres.length > 0 && (
          <div className="poster__genres">
            {item.genres.slice(0, 2).map((genre) => (
              <span key={genre.id} className="poster__genre">
                {genre.name}
              </span>
            ))}
          </div>
        )}
        {onStatusChange && (
          <ItemActions item={item} onStatusChange={onStatusChange} />
        )}
      </div>
    </div>
  );
}


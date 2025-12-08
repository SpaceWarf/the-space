import { useContext, useState } from "react";
import { DataContext } from "../../contexts/DataContext";
import { PlexService } from "../../services/plex";
import { RadarrService } from "../../services/radarr";
import { SonarrService } from "../../services/sonarr";
import { TmdbService } from "../../services/tmdb";
import type { Item, ItemStatus } from "../../state/item";
import type { List } from "../../state/list";
import { AddToListModal } from "../add-to-list-modal";
import { ItemActions } from "../item-actions";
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
  /** Lists for adding item to list modal */
  lists?: List[];
  /** Whether lists are loading */
  listsLoading?: boolean;
  /** Handler for adding item to a list */
  onAddToList?: (listId: string, tmdbId: number) => Promise<void>;
};

/**
 * Poster component
 * Displays a movie or TV series poster with metadata
 */
export function Poster({
  item,
  onClick,
  onStatusChange,
  onDelete,
  lists,
  listsLoading,
  onAddToList,
}: PosterProps) {
  const { radarrMovies, sonarrSeries, plexLibraryItems, refreshRadarrSonarr } =
    useContext(DataContext);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isAddToListModalOpen, setIsAddToListModalOpen] = useState(false);

  /**
   * Handles click to navigate to TMDB page
   */
  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      const tmdbUrl = TmdbService.getTmdbUrl(item.tmdbId, item.mediaType);
      window.open(tmdbUrl, "_blank", "noopener,noreferrer");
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

  const posterUrl = TmdbService.getImageUrl(item.posterPath);
  const hasPoster = Boolean(item.posterPath);

  /**
   * Determines download status for the item
   */
  const getDownloadStatus = (): "fetching" | "downloaded" | null => {
    if (item.mediaType === "movie") {
      const radarrMovie = radarrMovies.find(
        (movie) => movie.tmdbId === item.tmdbId
      );
      if (radarrMovie) {
        if (radarrMovie.statistics.movieFileCount > 0) {
          return "downloaded";
        }
        return "fetching";
      }
    } else if (item.mediaType === "tv") {
      const sonarrSeriesItem = sonarrSeries.find(
        (series) => series.tmdbId === item.tmdbId
      );
      if (sonarrSeriesItem) {
        if (sonarrSeriesItem.statistics.episodeFileCount > 0) {
          return "downloaded";
        }
        return "fetching";
      }
    }
    return null;
  };

  const downloadStatus = getDownloadStatus();
  const isInDownloader = downloadStatus !== null;

  /**
   * Handles download button click
   */
  const handleDownloadClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDownloading || isInDownloader) {
      return;
    }

    try {
      setIsDownloading(true);
      if (item.mediaType === "movie") {
        await RadarrService.addMovie({
          title: item.title,
          tmdbId: item.tmdbId,
        });
      } else {
        await SonarrService.addSeries({
          title: item.title,
          tmdbId: item.tmdbId,
        });
      }
      // Refresh Radarr/Sonarr data to update the UI
      await refreshRadarrSonarr();
    } catch (error) {
      console.error("Failed to add item for download:", error);
      // TODO: Show error message to user
    } finally {
      setIsDownloading(false);
    }
  };

  /**
   * Finds matching Plex item by tmdbId first, then by title, then by radarr/sonarr title
   */
  const findMatchingPlexItem = () => {
    // First try to match by tmdbId
    if (item.tmdbId) {
      const matchByTmdbId = plexLibraryItems.find(
        (plexItem) => plexItem.tmdbId === item.tmdbId
      );
      if (matchByTmdbId) {
        return matchByTmdbId;
      }
    }

    // Fallback to title matching
    const normalizedTitle = item.title.toLowerCase().trim();
    const matchByTitle = plexLibraryItems.find((plexItem) => {
      const plexTitle = plexItem.title?.toLowerCase().trim();
      // For TV shows, also check grandparentTitle (series title)
      const plexSeriesTitle = plexItem.grandparentTitle?.toLowerCase().trim();
      return (
        plexTitle === normalizedTitle || plexSeriesTitle === normalizedTitle
      );
    });
    if (matchByTitle) {
      return matchByTitle;
    }

    // Third step: match by radarr/sonarr title
    if (item.tmdbId) {
      let downloaderTitle: string | undefined;

      if (item.mediaType === "movie") {
        const radarrMovie = radarrMovies.find(
          (movie) => movie.tmdbId === item.tmdbId
        );
        downloaderTitle = radarrMovie?.title;
      } else if (item.mediaType === "tv") {
        const sonarrSeriesItem = sonarrSeries.find(
          (series) => series.tmdbId === item.tmdbId
        );
        downloaderTitle = sonarrSeriesItem?.title;
      }

      if (downloaderTitle) {
        const normalizedDownloaderTitle = downloaderTitle.toLowerCase().trim();
        return plexLibraryItems.find((plexItem) => {
          const plexTitle = plexItem.title?.toLowerCase().trim();
          // For TV shows, also check grandparentTitle (series title)
          const plexSeriesTitle = plexItem.grandparentTitle
            ?.toLowerCase()
            .trim();
          return (
            plexTitle === normalizedDownloaderTitle ||
            plexSeriesTitle === normalizedDownloaderTitle
          );
        });
      }
    }

    return undefined;
  };

  const matchingPlexItem = findMatchingPlexItem();
  const canPlay =
    downloadStatus === "downloaded" && matchingPlexItem !== undefined;

  /**
   * Handles play button click
   */
  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (matchingPlexItem) {
      PlexService.openForPlayback(matchingPlexItem);
    }
  };

  /**
   * Handles delete button click
   */
  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete(item.id);
    }
  };

  /**
   * Handles add to list button click
   */
  const handleAddToListClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsAddToListModalOpen(true);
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
        {downloadStatus && (
          <div
            className={`poster__download-indicator poster__download-indicator--${downloadStatus}`}
            title={downloadStatus === "downloaded" ? "Downloaded" : "Fetching"}
            aria-label={
              downloadStatus === "downloaded" ? "Downloaded" : "Fetching"
            }
          >
            <i className="fas fa-download" />
          </div>
        )}
        {!isInDownloader && (
          <button
            type="button"
            className="poster__download"
            onClick={handleDownloadClick}
            disabled={isDownloading}
            aria-label="Add to download"
            title="Add to download"
          >
            <i
              className={`fas ${
                isDownloading ? "fa-spinner fa-spin" : "fa-download"
              }`}
            />
          </button>
        )}
        {canPlay && (
          <button
            type="button"
            className="poster__play"
            onClick={handlePlayClick}
            aria-label="Play in Plex"
            title="Play in Plex"
          >
            <i className="fas fa-play" />
          </button>
        )}
        {onAddToList && lists && (
          <button
            type="button"
            className="poster__add-to-list"
            onClick={handleAddToListClick}
            aria-label="Add to list"
            title="Add to list"
          >
            <i className="fas fa-list" />
          </button>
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
        <div className="poster__rating-container">
          {item.mediaType === "tv" && item.seasonNumber !== undefined && (
            <span className="poster__season-badge">
              S{item.seasonNumber}
            </span>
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
          {item.mediaType === "movie" && (
            <>
              <span className="poster__separator">•</span>
              <span className="poster__runtime">{formatRuntime()}</span>
            </>
          )}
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

      {onAddToList && lists && (
        <AddToListModal
          isOpen={isAddToListModalOpen}
          onClose={() => setIsAddToListModalOpen(false)}
          item={item}
          lists={lists}
          loading={listsLoading}
          onAddToList={onAddToList}
        />
      )}
    </div>
  );
}

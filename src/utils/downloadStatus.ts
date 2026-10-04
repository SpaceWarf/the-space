import type { DownloadStatus } from "../constants";
import { DOWNLOAD_STATUS } from "../constants";
import type { Item } from "../state/item";
import type { RadarrMovie, RadarrQueueItem } from "../state/radarr";
import type { SonarrQueueItem, SonarrSeries } from "../state/sonarr";

/**
 * Determines the download status for a Radarr movie.
 *
 * Resolution order:
 * 1. Has a file on disk -> downloaded
 * 2. Present in the active download queue -> queued
 * 3. Not yet available per minimum availability -> unreleased
 * 4. Otherwise (available, monitored, no file) -> missing
 *
 * @param movie - The Radarr movie record
 * @param radarrQueue - Current Radarr download queue items
 * @returns The derived download status
 */
export function getMovieDownloadStatus(
  movie: RadarrMovie,
  radarrQueue: RadarrQueueItem[],
): DownloadStatus {
  if (movie.statistics.movieFileCount > 0) {
    return DOWNLOAD_STATUS.DOWNLOADED;
  }
  const isQueued = radarrQueue.some(
    (queueItem) => queueItem.movieId === movie.id,
  );
  if (isQueued) {
    return DOWNLOAD_STATUS.QUEUED;
  }
  if (!movie.isAvailable) {
    return DOWNLOAD_STATUS.UNRELEASED;
  }
  return DOWNLOAD_STATUS.MISSING;
}

/**
 * Determines the download status for a Sonarr series.
 *
 * Resolution order:
 * 1. At least one episode downloaded -> downloaded (the series is playable,
 *    even if only a subset of seasons/episodes is present)
 * 2. Present in the active download queue -> queued
 * 3. No episodes have aired yet -> unreleased
 * 4. Otherwise (episodes have aired but none are downloaded) -> missing
 *
 * @param series - The Sonarr series record
 * @param sonarrQueue - Current Sonarr download queue items
 * @returns The derived download status
 */
export function getSeriesDownloadStatus(
  series: SonarrSeries,
  sonarrQueue: SonarrQueueItem[],
): DownloadStatus {
  if (!series.statistics) {
    return DOWNLOAD_STATUS.MISSING;
  }
  const { episodeFileCount, episodeCount } = series.statistics;
  if (episodeFileCount > 0) {
    return DOWNLOAD_STATUS.DOWNLOADED;
  }
  const isQueued = sonarrQueue.some(
    (queueItem) => queueItem.seriesId === series.id,
  );
  if (isQueued) {
    return DOWNLOAD_STATUS.QUEUED;
  }
  if (episodeCount === 0) {
    return DOWNLOAD_STATUS.UNRELEASED;
  }
  return DOWNLOAD_STATUS.MISSING;
}

/**
 * Determines the download status for a library item by matching it against
 * the relevant Radarr/Sonarr records and download queues.
 *
 * @param item - The library item to evaluate
 * @param radarrMovies - All Radarr movie records
 * @param sonarrSeries - All Sonarr series records
 * @param radarrQueue - Current Radarr download queue items
 * @param sonarrQueue - Current Sonarr download queue items
 * @returns The derived download status, or null when the item is not present
 * in Radarr/Sonarr
 */
export function getItemDownloadStatus(
  item: Item,
  radarrMovies: RadarrMovie[],
  sonarrSeries: SonarrSeries[],
  radarrQueue: RadarrQueueItem[],
  sonarrQueue: SonarrQueueItem[],
): DownloadStatus | null {
  if (item.mediaType === "movie") {
    const radarrMovie = radarrMovies.find(
      (movie) => movie.tmdbId === item.tmdbId,
    );
    if (radarrMovie) {
      return getMovieDownloadStatus(radarrMovie, radarrQueue);
    }
  } else if (item.mediaType === "tv") {
    const sonarrSeriesItem = sonarrSeries.find(
      (series) => series.tmdbId === item.tmdbId,
    );
    if (sonarrSeriesItem) {
      return getSeriesDownloadStatus(sonarrSeriesItem, sonarrQueue);
    }
  }
  return null;
}

/**
 * Human-readable labels for each download status, used for tooltips and
 * accessibility annotations.
 */
export const DOWNLOAD_STATUS_LABELS: Record<DownloadStatus, string> = {
  [DOWNLOAD_STATUS.DOWNLOADED]: "Downloaded",
  [DOWNLOAD_STATUS.QUEUED]: "Queued",
  [DOWNLOAD_STATUS.MISSING]: "Missing",
  [DOWNLOAD_STATUS.UNRELEASED]: "Unreleased",
};

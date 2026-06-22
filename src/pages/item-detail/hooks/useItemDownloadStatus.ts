import { useMemo } from "react";
import { DOWNLOAD_STATUS } from "../../../constants";
import type { Item } from "../../../state/item";
import type { PlexLibraryItem } from "../../../state/plex";
import type { RadarrMovie, RadarrQueueItem } from "../../../state/radarr";
import type { SonarrSeries, SonarrQueueItem } from "../../../state/sonarr";
import { getItemDownloadStatus } from "../../../utils/downloadStatus";

/**
 * Hook to determine download status and related information for an item
 */
export function useItemDownloadStatus(
  item: Item | null,
  radarrMovies: RadarrMovie[],
  sonarrSeries: SonarrSeries[],
  radarrQueue: RadarrQueueItem[],
  sonarrQueue: SonarrQueueItem[],
  plexLibraryItems: PlexLibraryItem[]
) {
  /**
   * Determines download status for the item
   */
  const downloadStatus = useMemo(() => {
    if (!item) {
      return null;
    }
    return getItemDownloadStatus(
      item,
      radarrMovies,
      sonarrSeries,
      radarrQueue,
      sonarrQueue
    );
  }, [item, radarrMovies, sonarrSeries, radarrQueue, sonarrQueue]);

  /**
   * Finds matching Plex item by tmdbId first, then by title, then by radarr/sonarr title
   */
  const matchingPlexItem = useMemo((): PlexLibraryItem | undefined => {
    if (!item) {
      return undefined;
    }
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
        plexTitle === normalizedTitle ||
        plexSeriesTitle === normalizedTitle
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
          const plexSeriesTitle = plexItem.grandparentTitle?.toLowerCase().trim();
          return (
            plexTitle === normalizedDownloaderTitle ||
            plexSeriesTitle === normalizedDownloaderTitle
          );
        });
      }
    }

    return undefined;
  }, [item, radarrMovies, sonarrSeries, plexLibraryItems]);

  /**
   * Gets the Radarr/Sonarr ID for the item
   */
  const downloaderId = useMemo((): number | null => {
    if (!item) {
      return null;
    }
    if (item.mediaType === "movie") {
      const radarrMovie = radarrMovies.find(
        (movie) => movie.tmdbId === item.tmdbId
      );
      return radarrMovie?.id ?? null;
    } else {
      const sonarrSeriesItem = sonarrSeries.find(
        (series) => series.tmdbId === item.tmdbId
      );
      return sonarrSeriesItem?.id ?? null;
    }
  }, [item, radarrMovies, sonarrSeries]);

  const canPlay =
    downloadStatus === DOWNLOAD_STATUS.DOWNLOADED &&
    matchingPlexItem !== undefined;
  const isInDownloader = downloadStatus !== null;

  return {
    downloadStatus,
    matchingPlexItem,
    downloaderId,
    canPlay,
    isInDownloader,
  };
}


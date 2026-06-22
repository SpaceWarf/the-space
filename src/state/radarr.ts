/**
 * Radarr movie response type
 */
export interface RadarrMovie {
  id: number;
  title: string;
  sortTitle: string;
  status: string;
  overview: string;
  inCinemas: string | null;
  physicalRelease: string | null;
  digitalRelease: string | null;
  images: Array<{
    coverType: string;
    url: string;
  }>;
  website: string | null;
  year: number;
  hasFile: boolean;
  youTubeTrailerId: string | null;
  studio: string | null;
  path: string;
  qualityProfileId: number;
  monitored: boolean;
  minimumAvailability: string;
  isAvailable: boolean;
  folderName: string;
  runtime: number;
  cleanTitle: string;
  imdbId: string | null;
  tmdbId: number;
  titleSlug: string;
  certification: string | null;
  genres: string[];
  tags: number[];
  added: string;
  ratings: {
    imdb: {
      votes: number;
      value: number;
      type: string;
    } | null;
    tmdb: {
      votes: number;
      value: number;
      type: string;
    } | null;
  };
  statistics: {
    previousAiring: string | null;
    movieFileCount: number;
    sizeOnDisk: number;
    percentOfMovies: number;
  };
}

/**
 * Radarr queue item type
 * Represents a movie currently being downloaded / processed in the queue
 */
export interface RadarrQueueItem {
  /** Queue record ID */
  id: number;
  /** ID of the movie this queue record belongs to */
  movieId: number;
  /** Current status of the queue item (e.g. "downloading", "queued") */
  status: string;
}

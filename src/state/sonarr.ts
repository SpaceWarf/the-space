/**
 * Sonarr series response type
 */
export interface SonarrSeries {
  id: number;
  title: string;
  sortTitle: string;
  status: string;
  ended: boolean;
  overview: string;
  network: string | null;
  airTime: string | null;
  images: Array<{
    coverType: string;
    url: string;
  }>;
  seasons: Array<{
    seasonNumber: number;
    monitored: boolean;
    statistics: {
      previousAiring: string | null;
      episodeFileCount: number;
      episodeCount: number;
      totalEpisodeCount: number;
      sizeOnDisk: number;
      percentOfEpisodes: number;
    };
  }>;
  year: number;
  path: string;
  qualityProfileId: number;
  languageProfileId: number;
  seasonFolder: boolean;
  monitored: boolean;
  useSceneNumbering: boolean;
  runtime: number;
  tvdbId: number;
  tvRageId: number | null;
  tvMazeId: number | null;
  tmdbId?: number;
  firstAired: string | null;
  seriesType: string;
  cleanTitle: string;
  imdbId: string | null;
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
    episodeFileCount: number;
    episodeCount: number;
    totalEpisodeCount: number;
    sizeOnDisk: number;
    percentOfEpisodes: number;
  };
}

/**
 * Sonarr queue item type
 * Represents an episode currently being downloaded / processed in the queue
 */
export interface SonarrQueueItem {
  /** Queue record ID */
  id: number;
  /** ID of the series this queue record belongs to */
  seriesId: number;
  /** Current status of the queue item (e.g. "downloading", "queued") */
  status: string;
}

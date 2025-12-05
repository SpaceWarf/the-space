export interface SonarrSeries {
  id: number;
  tvdbId: number;
  tmdbId: number;
  title: string;
  statistics: {
    seasonCount: number;
    episodeFileCount: number;
    episodeCount: number;
    totalEpisodeCount: number;
  };
}

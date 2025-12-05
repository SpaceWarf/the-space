export interface RadarrMovie {
  id: number;
  tmdbId: number;
  title: string;
  hasFile: boolean;
  statistics: {
    movieFileCount: number;
  };
}

export interface JellyfinLibraryItem {
  id: string;
  kind: "movie" | "series" | "episode";
  title: string;
  year?: number;
  addedAt?: string;
  tmdbId?: number;
  imdbId?: string;
  tvdbId?: number;
  seriesId?: string;
  seriesTitle?: string;
  seasonNumber?: number;
  playable: boolean;
}

export interface JellyfinCatalogResult {
  items: JellyfinLibraryItem[];
  error: string | null;
}

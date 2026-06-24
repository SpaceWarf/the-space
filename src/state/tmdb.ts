export interface TmdbMovieDetailsResponse {
  adult: boolean;
  backdrop_path: string;
  belongs_to_collection: TmdbCollection | null;
  budget: number;
  genres: TmdbGenre[];
  homepage: string;
  id: number;
  imdb_id: string;
  origin_country: string[];
  original_language: string;
  original_title: string;
  overview: string;
  popularity: number;
  poster_path: string;
  production_companies: TmdbProductionCompany[];
  production_countries: TmdbProductionCountry[];
  release_date: string;
  revenue: number;
  runtime: number;
  spoken_languages: TmdbSpokenLanguage[];
  status: string;
  tagline: string;
  title: string;
  video: boolean;
  vote_average: number;
  vote_count: number;
}

export interface TmdbTvSeriesDetailsResponse {
  adult: boolean;
  backdrop_path: string;
  created_by: TmdbCreatedBy[];
  episode_run_time: number[];
  first_air_date: string;
  genres: TmdbGenre[];
  homepage: string;
  id: number;
  in_production: boolean;
  languages: string[];
  last_air_date: string;
  last_episode_to_air: TmdbEpisode | null;
  name: string;
  next_episode_to_air: TmdbEpisode | null;
  networks: TmdbNetwork[];
  number_of_episodes: number;
  number_of_seasons: number;
  origin_country: string[];
  original_language: string;
  original_name: string;
  overview: string;
  popularity: number;
  poster_path: string;
  production_companies: TmdbProductionCompany[];
  production_countries: TmdbProductionCountry[];
  seasons: TmdbSeason[];
  spoken_languages: TmdbSpokenLanguage[];
  status: string;
  tagline: string;
  type: string;
  vote_average: number;
  vote_count: number;
}

export interface TmdbCreatedBy {
  id: number;
  credit_id: string;
  name: string;
  original_name: string;
  gender: number;
  profile_path: string | null;
}

export interface TmdbEpisode {
  id: number;
  name: string;
  overview: string;
  vote_average: number;
  vote_count: number;
  air_date: string;
  episode_number: number;
  episode_type: string;
  production_code: string;
  runtime: number;
  season_number: number;
  show_id: number;
  still_path: string | null;
}

export interface TmdbNetwork {
  id: number;
  logo_path: string | null;
  name: string;
  origin_country: string;
}

export interface TmdbSeason {
  air_date: string;
  episode_count: number;
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  season_number: number;
  vote_average: number;
}

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbCollection {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
}

export interface TmdbProductionCompany {
  id: number;
  logo_path: string | null;
  name: string;
  origin_country: string;
}

export interface TmdbProductionCountry {
  iso_3166_1: string;
  name: string;
}

export interface TmdbSpokenLanguage {
  english_name: string;
  iso_639_1: string;
  name: string;
}

export interface TmdbCreditsResponse {
  id: number;
  cast: TmdbCastMember[];
  crew: TmdbCrewMember[];
}

export interface TmdbCastMember {
  adult: boolean;
  gender: number;
  id: number;
  known_for_department: string;
  name: string;
  original_name: string;
  popularity: number;
  profile_path: string | null;
  cast_id: number;
  character: string;
  credit_id: string;
  order: number;
}

export interface TmdbCrewMember {
  adult: boolean;
  gender: number;
  id: number;
  known_for_department: string;
  name: string;
  original_name: string;
  popularity: number;
  profile_path: string | null;
  credit_id: string;
  department: string;
  job: string;
}

/**
 * TMDB multi-search result item (for search endpoint)
 */
export interface TmdbMultiSearchResult {
  id: number;
  media_type: "movie" | "tv" | "person";
  title?: string;
  name?: string;
  poster_path: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
}

export type TmdbSearchResult =
  | TmdbMovieDetailsResponse
  | TmdbTvSeriesDetailsResponse;

export interface TmdbSearchResponse {
  page: number;
  results: TmdbSearchResult[];
  total_pages: number;
  total_results: number;
}

/**
 * A single movie result from the TMDB discover and recommendations endpoints.
 * These endpoints return genre ids (not full genre objects) and omit details
 * such as runtime.
 */
export interface TmdbDiscoverMovieResult {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  vote_count: number;
  popularity: number;
  genre_ids: number[];
  original_language: string;
  adult: boolean;
  video: boolean;
  /** Runtime in minutes (not returned by discover/recommendations endpoints) */
  runtime?: number;
  /** Media type; defaults to "movie" when absent (TV results set this to "tv") */
  mediaType?: "movie" | "tv";
}

/**
 * A single TV result from the TMDB /discover/tv endpoint (raw shape).
 */
export interface TmdbDiscoverTvResult {
  id: number;
  name: string;
  original_name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date: string;
  vote_average: number;
  vote_count: number;
  popularity: number;
  genre_ids: number[];
  original_language: string;
}

/**
 * Paginated response shape for the TMDB /discover/tv endpoint.
 */
export interface TmdbDiscoverTvResponse {
  page: number;
  results: TmdbDiscoverTvResult[];
  total_pages: number;
  total_results: number;
}

/**
 * Paginated response shape for the discover and recommendations endpoints.
 */
export interface TmdbDiscoverResponse {
  page: number;
  results: TmdbDiscoverMovieResult[];
  total_pages: number;
  total_results: number;
}

/**
 * Response shape for the TMDB movie genre list endpoint.
 */
export interface TmdbGenreListResponse {
  genres: TmdbGenre[];
}

/**
 * Response shape for the TMDB /find/{external_id} endpoint (movie results only).
 */
export interface TmdbFindResponse {
  movie_results: TmdbDiscoverMovieResult[];
}

/**
 * A person result from the TMDB person search endpoint.
 */
export interface TmdbPersonSearchResult {
  id: number;
  name: string;
  known_for_department: string;
  profile_path: string | null;
  popularity: number;
}

/**
 * Response shape for the TMDB person search endpoint.
 */
export interface TmdbPersonSearchResponse {
  page: number;
  results: TmdbPersonSearchResult[];
  total_pages: number;
  total_results: number;
}

/**
 * Enriched item data combining search results with detailed information
 * This type includes all essential fields for storing in the database
 */
export interface TmdbEnrichedItem {
  // Basic identifiers
  tmdbId: number;
  title: string;
  mediaType: "movie" | "tv";

  // Visual assets
  posterPath: string | null;
  backdropPath: string | null;

  // Metadata
  overview: string;
  releaseDate: string | null;
  voteAverage: number | null;
  voteCount: number;
  popularity: number;

  // Additional details from full response
  genres: TmdbGenre[];
  originalLanguage: string;
  originalTitle: string; // original_title for movies, original_name for TV
  status: string;
  tagline: string;
  homepage: string;

  // Movie-specific fields
  runtime?: number; // minutes
  budget?: number;
  revenue?: number;
  imdbId?: string;

  // TV-specific fields
  numberOfSeasons?: number;
  numberOfEpisodes?: number;
  episodeRunTime?: number[]; // array of typical episode runtimes
  firstAirDate?: string;
  lastAirDate?: string;
  inProduction?: boolean;
  createdBy?: Array<{ id: number; name: string }>; // TV show creators
  networks?: Array<{ id: number; name: string }>; // TV show networks

  // Additional metadata
  productionCountries?: Array<{ iso_3166_1: string; name: string }>; // Production countries

  // Credits
  director?: string; // Director name (for movies)
  creator?: string; // Creator name (for TV shows - first creator from createdBy array)
  productionCompany?: string; // First production company name
}

import axios from "axios";
import type {
  LengthInterval,
  YearInterval,
} from "../components/filters/types";
import type { DiscoverFilters } from "../state/discover";
import type { DiscoverSortBy } from "../state/discover";
import type {
  TmdbCreditsResponse,
  TmdbDiscoverResponse,
  TmdbDiscoverTvResponse,
  TmdbEnrichedItem,
  TmdbFindResponse,
  TmdbGenre,
  TmdbGenreListResponse,
  TmdbMovieDetailsResponse,
  TmdbMultiSearchResult,
  TmdbPersonSearchResponse,
  TmdbPersonSearchResult,
  TmdbSeason,
  TmdbTvSeriesDetailsResponse,
} from "../state/tmdb";
import { ErrorHandler } from "../utils/errorHandler";

/**
 * TMDB API base URL
 */
const TMDB_BASE_URL = "https://api.themoviedb.org/3";

/**
 * Gets TMDB access token from environment variables
 */
function getAccessToken(): string {
  const accessToken = import.meta.env.VITE_ENV_TMDB_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error("TMDB access token is not configured");
  }
  return accessToken;
}

/**
 * Builds TMDB API URL
 */
function buildUrl(
  endpoint: string,
  params: Record<string, string | number> = {}
): string {
  const queryParams = new URLSearchParams(
    Object.entries(params).reduce((acc, [key, value]) => {
      acc[key] = String(value);
      return acc;
    }, {} as Record<string, string>)
  );
  const queryString = queryParams.toString();
  return `${TMDB_BASE_URL}${endpoint}${queryString ? `?${queryString}` : ""}`;
}

/**
 * Gets axios config with Bearer token authentication
 */
function getAuthConfig() {
  return {
    headers: {
      Authorization: `Bearer ${getAccessToken()}`,
    },
  };
}

/**
 * Service for interacting with The Movie Database (TMDB) API
 */
export class TmdbService {
  /**
   * Gets the full image URL from a poster path
   * @param posterPath - The poster/backdrop path from TMDB
   * @param size - Optional image size (default: "w500", can be "original" for full size)
   */
  static getImageUrl(posterPath: string | null, size: string = "w500"): string {
    if (!posterPath) {
      return "";
    }
    const baseUrl = "https://image.tmdb.org/t/p";
    return `${baseUrl}/${size}${posterPath}`;
  }

  /**
   * Gets the TMDB page URL for an item
   */
  static getTmdbUrl(tmdbId: number, mediaType: "movie" | "tv"): string {
    return `https://www.themoviedb.org/${mediaType}/${tmdbId}`;
  }

  /**
   * Searches for movies and TV series
   */
  static async search(
    query: string,
    page: number = 1
  ): Promise<{
    page: number;
    results: TmdbMultiSearchResult[];
    total_pages: number;
    total_results: number;
  }> {
    try {
      const response = await axios.get<{
        page: number;
        results: TmdbMultiSearchResult[];
        total_pages: number;
        total_results: number;
      }>(buildUrl("/search/multi", { query, page }), getAuthConfig());
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Failed to search TMDB");
      throw error;
    }
  }

  /**
   * Maps a year decade interval to an inclusive [start, end] year range.
   * A null bound means "open" (no lower/upper limit).
   * @param interval - The year interval
   * @returns The start and end years (null = unbounded)
   */
  private static yearIntervalRange(interval: YearInterval): {
    start: number | null;
    end: number | null;
  } {
    const currentYear = new Date().getFullYear();
    switch (interval) {
      case "before_1940":
        return { start: null, end: 1939 };
      case "1940s":
        return { start: 1940, end: 1949 };
      case "1950s":
        return { start: 1950, end: 1959 };
      case "1960s":
        return { start: 1960, end: 1969 };
      case "1970s":
        return { start: 1970, end: 1979 };
      case "1980s":
        return { start: 1980, end: 1989 };
      case "1990s":
        return { start: 1990, end: 1999 };
      case "2000s":
        return { start: 2000, end: 2009 };
      case "2010s":
        return { start: 2010, end: 2019 };
      case "2020s":
        return { start: 2020, end: currentYear };
    }
  }

  /**
   * Maps a runtime-length interval to an inclusive [start, end] minute range.
   * A null bound means "open" (no lower/upper limit).
   * @param interval - The length interval
   * @returns The start and end minutes (null = unbounded)
   */
  private static lengthIntervalRange(interval: LengthInterval): {
    start: number | null;
    end: number | null;
  } {
    switch (interval) {
      case "less_than_60":
        return { start: 0, end: 59 };
      case "60_90":
        return { start: 60, end: 90 };
      case "90_120":
        return { start: 90, end: 120 };
      case "more_than_120":
        return { start: 120, end: null };
    }
  }

  /**
   * Maps a neutral sort key to the TMDB sort_by value for movie discovery.
   * @param sortBy - The neutral sort key
   * @returns The TMDB sort_by value
   */
  private static movieSortParam(sortBy: DiscoverSortBy): string {
    switch (sortBy) {
      case "popularity":
        return "popularity.desc";
      case "rating":
        return "vote_average.desc";
      case "newest":
        return "primary_release_date.desc";
      case "revenue":
        return "revenue.desc";
    }
  }

  /**
   * Maps a neutral sort key to the TMDB sort_by value for TV discovery.
   * "revenue" is not supported for TV and falls back to popularity.
   * @param sortBy - The neutral sort key
   * @returns The TMDB sort_by value
   */
  private static tvSortParam(sortBy: DiscoverSortBy): string {
    switch (sortBy) {
      case "rating":
        return "vote_average.desc";
      case "newest":
        return "first_air_date.desc";
      case "popularity":
      case "revenue":
        return "popularity.desc";
    }
  }

  /**
   * Builds the TMDB /discover/movie query parameters from Discover filters.
   *
   * Year and length intervals are collapsed into a single bounding range (TMDB
   * discover only supports one date/runtime range), so disjoint selections are
   * treated as the span from the earliest start to the latest end.
   *
   * @param filters - The active Discover filters
   * @param page - The page of results to request
   * @returns A params record consumable by buildUrl
   */
  private static buildDiscoverParams(
    filters: DiscoverFilters,
    page: number
  ): Record<string, string | number> {
    const params: Record<string, string | number> = {
      include_adult: "false",
      include_video: "false",
      language: "en-US",
      page,
      sort_by: this.movieSortParam(filters.sortBy),
      // Require a minimum number of votes so results are not dominated by
      // obscure titles with a single high rating.
      "vote_count.gte": 100,
    };

    if (filters.genreIds.length > 0) {
      params.with_genres = filters.genreIds.join(",");
    }

    if (filters.yearIntervals.length > 0) {
      const ranges = filters.yearIntervals.map((interval) =>
        this.yearIntervalRange(interval)
      );
      const hasOpenStart = ranges.some((range) => range.start === null);
      const starts = ranges
        .map((range) => range.start)
        .filter((start): start is number => start !== null);
      const ends = ranges
        .map((range) => range.end)
        .filter((end): end is number => end !== null);

      if (!hasOpenStart && starts.length > 0) {
        params["primary_release_date.gte"] = `${Math.min(...starts)}-01-01`;
      }
      if (ends.length > 0) {
        params["primary_release_date.lte"] = `${Math.max(...ends)}-12-31`;
      }
    }

    if (filters.ratingFilter !== "all") {
      params["vote_average.gte"] = Number.parseInt(filters.ratingFilter, 10);
    }

    if (filters.lengthIntervals.length > 0) {
      const ranges = filters.lengthIntervals.map((interval) =>
        this.lengthIntervalRange(interval)
      );
      const hasOpenEnd = ranges.some((range) => range.end === null);
      const starts = ranges
        .map((range) => range.start)
        .filter((start): start is number => start !== null);
      const ends = ranges
        .map((range) => range.end)
        .filter((end): end is number => end !== null);

      if (starts.length > 0) {
        params["with_runtime.gte"] = Math.min(...starts);
      }
      if (!hasOpenEnd && ends.length > 0) {
        params["with_runtime.lte"] = Math.max(...ends);
      }
    }

    if (filters.originalLanguage !== null) {
      params.with_original_language = filters.originalLanguage;
    }

    if (filters.cast.length > 0) {
      // Pipe-separated cast ids are OR-combined by TMDB (any of the actors).
      params.with_cast = filters.cast.map((person) => person.id).join("|");
    }

    return params;
  }

  /**
   * Discovers movies matching the supplied filters.
   * @param filters - The active Discover filters
   * @param page - The page of results to request (defaults to 1)
   * @returns The paginated discover response
   */
  static async discoverMovies(
    filters: DiscoverFilters,
    page: number = 1
  ): Promise<TmdbDiscoverResponse> {
    try {
      const response = await axios.get<TmdbDiscoverResponse>(
        buildUrl("/discover/movie", this.buildDiscoverParams(filters, page)),
        getAuthConfig()
      );
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Discover Movies");
      throw error;
    }
  }

  /**
   * Builds the TMDB /discover/tv query parameters from Discover filters. Uses
   * first-air-date bounds for the year range and a TV-specific sort. Cast is not
   * supported by the TV discover endpoint.
   * @param filters - The active Discover filters
   * @param page - The page of results to request
   * @returns A params record consumable by buildUrl
   */
  private static buildDiscoverTvParams(
    filters: DiscoverFilters,
    page: number
  ): Record<string, string | number> {
    const params: Record<string, string | number> = {
      include_adult: "false",
      language: "en-US",
      page,
      sort_by: this.tvSortParam(filters.sortBy),
      // TV titles accrue fewer votes than movies, so use a lower floor.
      "vote_count.gte": 50,
    };

    if (filters.genreIds.length > 0) {
      params.with_genres = filters.genreIds.join(",");
    }

    if (filters.yearIntervals.length > 0) {
      const ranges = filters.yearIntervals.map((interval) =>
        this.yearIntervalRange(interval)
      );
      const hasOpenStart = ranges.some((range) => range.start === null);
      const starts = ranges
        .map((range) => range.start)
        .filter((start): start is number => start !== null);
      const ends = ranges
        .map((range) => range.end)
        .filter((end): end is number => end !== null);

      if (!hasOpenStart && starts.length > 0) {
        params["first_air_date.gte"] = `${Math.min(...starts)}-01-01`;
      }
      if (ends.length > 0) {
        params["first_air_date.lte"] = `${Math.max(...ends)}-12-31`;
      }
    }

    if (filters.ratingFilter !== "all") {
      params["vote_average.gte"] = Number.parseInt(filters.ratingFilter, 10);
    }

    return params;
  }

  /**
   * Discovers TV series matching the supplied filters. TV results are mapped
   * into the shared discover-result shape (with mediaType "tv").
   * @param filters - The active Discover filters
   * @param page - The page of results to request (defaults to 1)
   * @returns The paginated discover response (movie-shaped)
   */
  static async discoverTv(
    filters: DiscoverFilters,
    page: number = 1
  ): Promise<TmdbDiscoverResponse> {
    try {
      const response = await axios.get<TmdbDiscoverTvResponse>(
        buildUrl("/discover/tv", this.buildDiscoverTvParams(filters, page)),
        getAuthConfig()
      );
      return {
        page: response.data.page,
        total_pages: response.data.total_pages,
        total_results: response.data.total_results,
        results: response.data.results.map((tv) => ({
          id: tv.id,
          title: tv.name,
          original_title: tv.original_name,
          overview: tv.overview,
          poster_path: tv.poster_path,
          backdrop_path: tv.backdrop_path,
          release_date: tv.first_air_date,
          vote_average: tv.vote_average,
          vote_count: tv.vote_count,
          popularity: tv.popularity,
          genre_ids: tv.genre_ids,
          original_language: tv.original_language,
          adult: false,
          video: false,
          mediaType: "tv",
        })),
      };
    } catch (error) {
      ErrorHandler.handle(error, "Discover TV");
      throw error;
    }
  }

  /**
   * Gets movie recommendations for a given movie (TMDB's "recommendations"
   * graph, i.e. people who liked this also liked).
   * @param tmdbId - The seed movie's TMDB id
   * @param page - The page of results to request (defaults to 1)
   * @returns The paginated recommendations response
   */
  static async getMovieRecommendations(
    tmdbId: number,
    page: number = 1
  ): Promise<TmdbDiscoverResponse> {
    try {
      const response = await axios.get<TmdbDiscoverResponse>(
        buildUrl(`/movie/${tmdbId}/recommendations`, { page }),
        getAuthConfig()
      );
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Movie Recommendations");
      throw error;
    }
  }

  /**
   * Gets similar movies for a given movie (TMDB's metadata-based similarity,
   * i.e. movies with the same genres, themes, and keywords).
   * @param tmdbId - The seed movie's TMDB id
   * @param page - The page of results to request (defaults to 1)
   * @returns The paginated similar movies response
   */
  static async getSimilar(
    tmdbId: number,
    page: number = 1
  ): Promise<TmdbDiscoverResponse> {
    try {
      const response = await axios.get<TmdbDiscoverResponse>(
        buildUrl(`/movie/${tmdbId}/similar`, { page }),
        getAuthConfig()
      );
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Similar Movies");
      throw error;
    }
  }

  /**
   * Resolves an IMDb id to a TMDB movie id via the /find endpoint.
   * @param imdbId - The IMDb id (e.g. "tt0133093")
   * @returns The matching TMDB movie id, or null if none/unavailable
   */
  static async findByImdbId(imdbId: string): Promise<number | null> {
    const trimmed = imdbId.trim();
    if (!trimmed) {
      return null;
    }
    try {
      const response = await axios.get<TmdbFindResponse>(
        buildUrl(`/find/${trimmed}`, { external_source: "imdb_id" }),
        getAuthConfig()
      );
      return response.data.movie_results[0]?.id ?? null;
    } catch (error) {
      ErrorHandler.handle(error, "TMDB Find by IMDb");
      return null;
    }
  }

  /**
   * Searches for a movie by title (and optional year) and returns the top
   * match's TMDB id. Fuzzy fallback used when no external id is available.
   * @param title - The movie title
   * @param year - The release year (optional, improves accuracy)
   * @returns The top match's TMDB id, or null if none/unavailable
   */
  static async searchMovieByTitleYear(
    title: string,
    year?: number
  ): Promise<number | null> {
    const trimmed = title.trim();
    if (!trimmed) {
      return null;
    }
    try {
      const params: Record<string, string | number> = {
        query: trimmed,
        page: 1,
      };
      if (year !== undefined) {
        params.primary_release_year = year;
      }
      const response = await axios.get<TmdbDiscoverResponse>(
        buildUrl("/search/movie", params),
        getAuthConfig()
      );
      return response.data.results[0]?.id ?? null;
    } catch (error) {
      ErrorHandler.handle(error, "TMDB Search Movie");
      return null;
    }
  }

  /**
   * Searches TMDB people by name, limited to actors (for the Discover cast
   * filter), ordered by popularity.
   * @param query - The person search query
   * @returns Matching actors
   */
  static async searchPeople(query: string): Promise<TmdbPersonSearchResult[]> {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }
    try {
      const response = await axios.get<TmdbPersonSearchResponse>(
        buildUrl("/search/person", { query: trimmed, page: 1 }),
        getAuthConfig()
      );
      return response.data.results
        .filter((person) => person.known_for_department === "Acting")
        .sort((a, b) => b.popularity - a.popularity);
    } catch (error) {
      ErrorHandler.handle(error, "Search TMDB People");
      throw error;
    }
  }

  /**
   * Gets the list of official TMDB TV genres (id + name).
   * @returns The list of TV genres
   */
  static async getTvGenres(): Promise<TmdbGenre[]> {
    try {
      const response = await axios.get<TmdbGenreListResponse>(
        buildUrl("/genre/tv/list", { language: "en" }),
        getAuthConfig()
      );
      return response.data.genres;
    } catch (error) {
      ErrorHandler.handle(error, "Fetch TV Genres");
      throw error;
    }
  }

  /**
   * Gets the list of official TMDB movie genres (id + name).
   * @returns The list of movie genres
   */
  static async getMovieGenres(): Promise<TmdbGenre[]> {
    try {
      const response = await axios.get<TmdbGenreListResponse>(
        buildUrl("/genre/movie/list", { language: "en" }),
        getAuthConfig()
      );
      return response.data.genres;
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Movie Genres");
      throw error;
    }
  }

  /**
   * Gets movie details by TMDB ID
   */
  static async getMovieDetails(
    tmdbId: number
  ): Promise<TmdbMovieDetailsResponse> {
    try {
      const response = await axios.get<TmdbMovieDetailsResponse>(
        buildUrl(`/movie/${tmdbId}`),
        getAuthConfig()
      );
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Fetch TMDB Movie Details");
      throw error;
    }
  }

  /**
   * Gets TV series details by TMDB ID
   */
  static async getTvDetails(
    tmdbId: number
  ): Promise<TmdbTvSeriesDetailsResponse> {
    try {
      const response = await axios.get<TmdbTvSeriesDetailsResponse>(
        buildUrl(`/tv/${tmdbId}`),
        getAuthConfig()
      );
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Fetch TMDB TV Details");
      throw error;
    }
  }

  /**
   * Gets seasons for a TV series
   */
  static async getTvSeasons(tmdbId: number): Promise<TmdbSeason[]> {
    try {
      const tvDetails = await this.getTvDetails(tmdbId);
      return tvDetails.seasons || [];
    } catch (error) {
      ErrorHandler.handle(error, "Fetch TMDB TV Seasons");
      throw error;
    }
  }

  /**
   * Gets credits for a movie or TV series
   */
  static async getCredits(
    tmdbId: number,
    mediaType: "movie" | "tv"
  ): Promise<TmdbCreditsResponse> {
    try {
      const endpoint = `/${mediaType}/${tmdbId}/credits`;
      const response = await axios.get<TmdbCreditsResponse>(
        buildUrl(endpoint),
        getAuthConfig()
      );
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Fetch TMDB Credits");
      throw error;
    }
  }

  /**
   * Enriches a search result with full details
   */
  static async enrichItem(
    result: TmdbMultiSearchResult
  ): Promise<TmdbEnrichedItem> {
    try {
      if (result.media_type === "movie") {
        const [details, credits] = await Promise.all([
          this.getMovieDetails(result.id),
          this.getCredits(result.id, "movie"),
        ]);

        // Extract director from crew
        const director = credits.crew.find(
          (member) => member.job === "Director"
        );

        // Extract first production company
        const productionCompany =
          details.production_companies?.[0]?.name || undefined;

        return {
          tmdbId: details.id,
          title: details.title,
          mediaType: "movie",
          posterPath: details.poster_path,
          backdropPath: details.backdrop_path,
          overview: details.overview,
          releaseDate: details.release_date,
          voteAverage: details.vote_average,
          voteCount: details.vote_count,
          popularity: details.popularity,
          genres: details.genres,
          originalLanguage: details.original_language,
          originalTitle: details.original_title,
          status: details.status,
          tagline: details.tagline,
          homepage: details.homepage,
          runtime: details.runtime,
          budget: details.budget,
          revenue: details.revenue,
          imdbId: details.imdb_id,
          director: director?.name,
          productionCountries: details.production_countries,
          ...(productionCompany && { productionCompany }), // Only include if it exists
        };
      } else if (result.media_type === "tv") {
        const details = await this.getTvDetails(result.id);

        // Extract first creator
        const creator = details.created_by?.[0]?.name || undefined;

        // Extract first production company
        const productionCompany =
          details.production_companies?.[0]?.name || undefined;

        return {
          tmdbId: details.id,
          title: details.name,
          mediaType: "tv",
          posterPath: details.poster_path,
          backdropPath: details.backdrop_path,
          overview: details.overview,
          releaseDate: details.first_air_date,
          voteAverage: details.vote_average,
          voteCount: details.vote_count,
          popularity: details.popularity,
          genres: details.genres,
          originalLanguage: details.original_language,
          originalTitle: details.original_name,
          status: details.status,
          tagline: details.tagline,
          homepage: details.homepage,
          numberOfSeasons: details.number_of_seasons,
          numberOfEpisodes: details.number_of_episodes,
          episodeRunTime: details.episode_run_time,
          firstAirDate: details.first_air_date,
          lastAirDate: details.last_air_date,
          inProduction: details.in_production,
          createdBy: details.created_by?.map((creator) => ({
            id: creator.id,
            name: creator.name,
          })),
          networks: details.networks?.map((network) => ({
            id: network.id,
            name: network.name,
          })),
          productionCountries: details.production_countries,
          creator, // First creator for TV shows
          ...(productionCompany && { productionCompany }), // Only include if it exists
        };
      } else {
        throw new Error(`Unsupported media type: ${result.media_type}`);
      }
    } catch (error) {
      ErrorHandler.handle(error, "Enrich TMDB Item");
      throw error;
    }
  }

  /**
   * Enriches an item from just a TMDB ID and media type
   * Used for syncing items from shared collections
   * @param tmdbId TMDB ID of the item
   * @param mediaType Media type ("movie" or "tv")
   * @returns Enriched item data
   */
  static async enrichItemFromId(
    tmdbId: number,
    mediaType: "movie" | "tv"
  ): Promise<TmdbEnrichedItem> {
    try {
      if (mediaType === "movie") {
        const [details, credits] = await Promise.all([
          this.getMovieDetails(tmdbId),
          this.getCredits(tmdbId, "movie"),
        ]);

        // Extract director from crew
        const director = credits.crew.find(
          (member) => member.job === "Director"
        );

        // Extract first production company
        const productionCompany =
          details.production_companies?.[0]?.name || undefined;

        return {
          tmdbId: details.id,
          title: details.title,
          mediaType: "movie",
          posterPath: details.poster_path,
          backdropPath: details.backdrop_path,
          overview: details.overview,
          releaseDate: details.release_date,
          voteAverage: details.vote_average,
          voteCount: details.vote_count,
          popularity: details.popularity,
          genres: details.genres,
          originalLanguage: details.original_language,
          originalTitle: details.original_title,
          status: details.status,
          tagline: details.tagline,
          homepage: details.homepage,
          runtime: details.runtime,
          budget: details.budget,
          revenue: details.revenue,
          imdbId: details.imdb_id,
          director: director?.name,
          productionCountries: details.production_countries,
          ...(productionCompany && { productionCompany }),
        };
      } else {
        const details = await this.getTvDetails(tmdbId);

        // Extract first creator
        const creator = details.created_by?.[0]?.name || undefined;

        // Extract first production company
        const productionCompany =
          details.production_companies?.[0]?.name || undefined;

        return {
          tmdbId: details.id,
          title: details.name,
          mediaType: "tv",
          posterPath: details.poster_path,
          backdropPath: details.backdrop_path,
          overview: details.overview,
          releaseDate: details.first_air_date,
          voteAverage: details.vote_average,
          voteCount: details.vote_count,
          popularity: details.popularity,
          genres: details.genres,
          originalLanguage: details.original_language,
          originalTitle: details.original_name,
          status: details.status,
          tagline: details.tagline,
          homepage: details.homepage,
          numberOfSeasons: details.number_of_seasons,
          numberOfEpisodes: details.number_of_episodes,
          episodeRunTime: details.episode_run_time,
          firstAirDate: details.first_air_date,
          lastAirDate: details.last_air_date,
          inProduction: details.in_production,
          createdBy: details.created_by?.map((creator) => ({
            id: creator.id,
            name: creator.name,
          })),
          networks: details.networks?.map((network) => ({
            id: network.id,
            name: network.name,
          })),
          productionCountries: details.production_countries,
          creator,
          ...(productionCompany && { productionCompany }),
        };
      }
    } catch (error) {
      ErrorHandler.handle(error, "Enrich Item from ID");
      throw error;
    }
  }
}

import axios from "axios";
import type {
  TmdbCreditsResponse,
  TmdbEnrichedItem,
  TmdbMovieDetailsResponse,
  TmdbMultiSearchResult,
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

import type { RadarrMovie } from "../state/radarr";
import { ErrorHandler } from "../utils/errorHandler";
import { serverSideDelete, serverSideGet, serverSidePost } from "./functions";

/**
 * Service for interacting with Radarr API
 */
export class RadarrService {
  /**
   * Gets the Radarr base URL from environment variables
   */
  private static getBaseUrl(): string {
    const baseUrl = import.meta.env.VITE_ENV_RADARR_API_URL;
    if (!baseUrl) {
      throw new Error("Radarr base URL is not configured");
    }
    return baseUrl;
  }

  /**
   * Gets the Radarr API key from environment variables
   */
  private static getApiKey(): string {
    const apiKey = import.meta.env.VITE_ENV_RADARR_API_KEY;
    if (!apiKey) {
      throw new Error("Radarr API key is not configured");
    }
    return apiKey;
  }

  /**
   * Gets the Radarr folder path from environment variables
   */
  private static getFolderPath(): string {
    const folderPath = import.meta.env.VITE_ENV_RADARR_FOLDER_PATH;
    if (!folderPath) {
      throw new Error("Radarr folder path is not configured");
    }
    return folderPath;
  }

  /**
   * Builds Radarr API URL with authentication
   */
  private static buildUrl(endpoint: string): string {
    const baseUrl = this.getBaseUrl();
    const apiKey = this.getApiKey();
    const separator = endpoint.includes("?") ? "&" : "?";
    return `${baseUrl}${endpoint}${separator}apikey=${apiKey}`;
  }

  static getMoviesUrl(): string {
    return this.buildUrl("movie");
  }

  /**
   * Builds the Radarr download queue URL.
   * A large page size is requested so the full queue is returned in one call.
   */
  static getQueueUrl(): string {
    return this.buildUrl("queue?pageSize=1000");
  }

  static async getMovieById(tmdbId: number): Promise<RadarrMovie> {
    try {
      const url = this.buildUrl(`movie/lookup?term=tmdb:${tmdbId}`);
      const response = await serverSideGet<RadarrMovie[]>(url);
      return response.data[0];
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Movie from Radarr");
      throw error;
    }
  }

  /**
   * Adds a movie to Radarr for download
   */
  static async addMovie(movie: RadarrMovie): Promise<RadarrMovie> {
    try {
      const url = this.buildUrl("movie");
      const payload = {
        title: movie.title,
        tmdbId: movie.tmdbId,
        monitored: true,
        minimumAvailability: "released",
        qualityProfileId: 7,
        rootFolderPath: this.getFolderPath(),
        addOptions: {
          monitor: "movieOnly",
          searchForMovie: true,
        },
      };

      const response = await serverSidePost<RadarrMovie>(url, payload);
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Add Movie to Radarr");
      throw error;
    }
  }

  /**
   * Deletes a movie from Radarr
   */
  static async deleteMovie(
    movieId: number,
    deleteFiles: boolean = false,
  ): Promise<void> {
    try {
      const url = this.buildUrl(
        `movie/${movieId}${deleteFiles ? "?deleteFiles=true" : ""}`,
      );
      await serverSideDelete<void>(url);
    } catch (error) {
      ErrorHandler.handle(error, "Delete Movie from Radarr");
      throw error;
    }
  }
}

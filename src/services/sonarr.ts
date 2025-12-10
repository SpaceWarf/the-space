import type { SonarrSeries } from "../state/sonarr";
import { ErrorHandler } from "../utils/errorHandler";
import { serverSideDelete, serverSideGet, serverSidePost } from "./functions";

/**
 * Service for interacting with Sonarr API
 */
export class SonarrService {
  /**
   * Gets the Sonarr base URL from environment variables
   */
  private static getBaseUrl(): string {
    const baseUrl = import.meta.env.VITE_ENV_SONARR_API_URL;
    if (!baseUrl) {
      throw new Error("Sonarr base URL is not configured");
    }
    return baseUrl;
  }

  /**
   * Gets the Sonarr API key from environment variables
   */
  private static getApiKey(): string {
    const apiKey = import.meta.env.VITE_ENV_SONARR_API_KEY;
    if (!apiKey) {
      throw new Error("Sonarr API key is not configured");
    }
    return apiKey;
  }

  /**
   * Gets the Sonarr folder path from environment variables
   */
  private static getFolderPath(): string {
    const folderPath = import.meta.env.VITE_ENV_SONARR_FOLDER_PATH;
    if (!folderPath) {
      throw new Error("Sonarr folder path is not configured");
    }
    return folderPath;
  }

  /**
   * Builds Sonarr API URL with authentication
   */
  private static buildUrl(endpoint: string): string {
    const baseUrl = this.getBaseUrl();
    const apiKey = this.getApiKey();
    const separator = endpoint.includes("?") ? "&" : "?";
    return `${baseUrl}${endpoint}${separator}apikey=${apiKey}`;
  }

  static getSeriesUrl(): string {
    return this.buildUrl("series");
  }

  /**
   * Gets all series from Sonarr
   * @deprecated Use `getMediaData()` from `services/functions` instead for better performance.
   * This method queries Sonarr individually. `getMediaData()` queries all three services (Plex, Radarr, Sonarr) in parallel.
   */
  static async getSeries(): Promise<SonarrSeries[]> {
    try {
      const url = this.buildUrl("series");
      const response = await serverSideGet<SonarrSeries[]>(url);
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Sonarr Series");
      throw error;
    }
  }

  /**
   * Adds a series to Sonarr for download
   */
  static async addSeries(series: {
    title: string;
    tmdbId: number;
  }): Promise<SonarrSeries> {
    try {
      const url = this.buildUrl("series");
      const payload = {
        title: series.title,
        tmdbId: series.tmdbId,
        monitored: true,
        minimumAvailability: "released",
        qualityProfileId: 4,
        rootFolderPath: this.getFolderPath(),
        addOptions: {
          monitor: "all",
          searchForMissingEpisodes: true,
        },
      };

      const response = await serverSidePost<SonarrSeries>(url, payload);
      return response.data;
    } catch (error) {
      ErrorHandler.handle(error, "Add Series to Sonarr");
      throw error;
    }
  }

  /**
   * Deletes a series from Sonarr
   */
  static async deleteSeries(
    seriesId: number,
    deleteFiles: boolean = false
  ): Promise<void> {
    try {
      const url = this.buildUrl(
        `series/${seriesId}${deleteFiles ? "?deleteFiles=true" : ""}`
      );
      await serverSideDelete<void>(url);
    } catch (error) {
      ErrorHandler.handle(error, "Delete Series from Sonarr");
      throw error;
    }
  }
}

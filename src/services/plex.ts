import type { PlexLibraryItem, PlexLibraryMetadata } from "../state/plex";
import { ErrorHandler } from "../utils/errorHandler";
import { serverSideGet } from "./functions";

/**
 * Service for interacting with Plex API
 */
export class PlexService {
  /**
   * Gets the Plex base URL from environment variables
   */
  private static getBaseUrl(): string {
    const baseUrl = import.meta.env.VITE_ENV_PLEX_API_URL;
    if (!baseUrl) {
      throw new Error("Plex base URL is not configured");
    }
    return baseUrl;
  }

  /**
   * Gets the Plex token from environment variables
   */
  private static getToken(): string {
    const token = import.meta.env.VITE_ENV_PLEX_TOKEN;
    if (!token) {
      throw new Error("Plex token is not configured");
    }
    return token;
  }

  /**
   * Gets the Plex server ID from environment variables
   */
  private static getServerId(): string {
    const serverId = import.meta.env.VITE_ENV_PLEX_SERVER_ID;
    if (!serverId) {
      throw new Error("Plex server ID is not configured");
    }
    return serverId;
  }

  /**
   * Builds Plex API URL with authentication
   */
  private static buildUrl(endpoint: string): string {
    const baseUrl = this.getBaseUrl();
    const token = this.getToken();
    return `${baseUrl}${endpoint}?X-Plex-Token=${token}`;
  }

  static getLibraryUrl(): string {
    return this.buildUrl("library/all");
  }

  /**
   * Gets all library metadata from Plex
   * @deprecated Use `getMediaData()` from `services/functions` instead for better performance.
   * This method queries Plex individually. `getMediaData()` queries all three services (Plex, Radarr, Sonarr) in parallel.
   */
  static async getAllLibraryMetadata(): Promise<PlexLibraryItem[]> {
    try {
      const url = this.buildUrl("library/all");
      const response = await serverSideGet<PlexLibraryMetadata>(url);
      return response.data.MediaContainer.Metadata;
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Plex Library Metadata");
      throw error;
    }
  }

  /**
   * Opens a Plex library item in the Plex web app for playback
   * @param item - The Plex library item to open
   */
  static openForPlayback(item: PlexLibraryItem): void {
    try {
      // Remove "/children" suffix from the key if present
      const itemKey = item.key.replace(/\/children$/, "");

      const serverId = this.getServerId();
      const encodedKey = encodeURIComponent(itemKey);
      const plexWebUrl = `https://app.plex.tv/desktop/#!/server/${serverId}/details?key=${encodedKey}`;

      window.open(plexWebUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      ErrorHandler.handle(error, "Open Plex Item for Playback");
      throw error;
    }
  }
}

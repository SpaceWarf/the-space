import type {
  PlexLibraryItem,
  PlexLibraryMetadata,
  PlexLibrarySection,
  PlexSectionsResponse,
} from "../state/plex";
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
   * Gets the configured Plex movies library section ID, if any.
   *
   * Unlike the token/base-URL getters this does not throw when unset: the
   * section ID is optional configuration that, when absent, lets callers fall
   * back to the server-wide recently-added endpoint.
   *
   * @returns The trimmed section ID, or undefined when not configured
   */
  static getMoviesSectionId(): string | undefined {
    const sectionId = import.meta.env.VITE_ENV_PLEX_MOVIES_SECTION_ID;
    if (typeof sectionId !== "string" || sectionId.trim().length === 0) {
      return undefined;
    }
    return sectionId.trim();
  }

  /**
   * Builds Plex API URL with authentication. Appends the token using the
   * correct separator so endpoints that already carry query parameters remain
   * valid.
   * @param endpoint - The Plex endpoint, optionally including a query string
   * @returns The fully-qualified, authenticated Plex URL
   */
  private static buildUrl(endpoint: string): string {
    const baseUrl = this.getBaseUrl();
    const token = this.getToken();
    const separator = endpoint.includes("?") ? "&" : "?";
    return `${baseUrl}${endpoint}${separator}X-Plex-Token=${token}`;
  }

  static getLibraryUrl(): string {
    // includeGuids=1 returns each item's external-id guids (tmdb://, imdb://) so
    // library items can be matched to TMDB/downloader items by id rather than by
    // brittle title comparison.
    return this.buildUrl("library/all?includeGuids=1");
  }

  /**
   * Builds the Plex "recently added" URL for the movie media type.
   *
   * Uses Plex's dedicated `/library/recentlyAdded` endpoint (sorted newest
   * first by the server) rather than fetching the whole library and sorting
   * client-side. The result count is bounded server-side via the
   * `X-Plex-Container-Size` parameter.
   *
   * @param limit - Maximum number of items to request from the server
   * @returns The authenticated recently-added URL
   */
  static getRecentlyAddedUrl(limit: number): string {
    // type=1 restricts results to movies; includeGuids=1 returns each item's
    // external-id guids (tmdb://, imdb://) so they can be matched reliably
    // instead of by fuzzy title search; the container params bound the count.
    return this.buildUrl(
      [
        "library/recentlyAdded?type=1",
        "includeGuids=1",
        "X-Plex-Container-Start=0",
        `X-Plex-Container-Size=${limit}`,
      ].join("&")
    );
  }

  /**
   * Fetches the most recently-added movies from the Plex server, newest first.
   *
   * @param limit - Maximum number of movies to return
   * @returns The recently-added Plex movie items (empty when none are found)
   * @throws Error if the request fails
   */
  static async getRecentlyAddedMovies(
    limit: number
  ): Promise<PlexLibraryItem[]> {
    try {
      const url = this.getRecentlyAddedUrl(limit);
      const response = await serverSideGet<PlexLibraryMetadata>(url);
      return response.data.MediaContainer.Metadata ?? [];
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Recently Added from Plex");
      throw error;
    }
  }

  /**
   * Builds the URL listing every library section on the Plex server.
   * @returns The authenticated `/library/sections` URL
   */
  static getSectionsUrl(): string {
    return this.buildUrl("library/sections");
  }

  /**
   * Fetches all library sections (Plex "libraries") defined on the server.
   * @returns The list of library sections (empty when none are defined)
   * @throws Error if the request fails
   */
  static async getLibrarySections(): Promise<PlexLibrarySection[]> {
    try {
      const url = this.getSectionsUrl();
      const response = await serverSideGet<PlexSectionsResponse>(url);
      return response.data.MediaContainer.Directory ?? [];
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Library Sections from Plex");
      throw error;
    }
  }

  /**
   * Fetches the movie library sections on the server, in the order Plex returns
   * them. A server can host more than one movie library.
   * @returns The movie library sections (empty when none exist)
   * @throws Error if the request fails
   */
  static async getMovieSections(): Promise<PlexLibrarySection[]> {
    const sections = await this.getLibrarySections();
    return sections.filter((section) => section.type === "movie");
  }

  /**
   * Builds the "recently added" URL scoped to a single library section.
   *
   * Unlike the server-wide endpoint, this returns only items belonging to the
   * given section, which is useful when several movie libraries exist. The
   * result count is bounded server-side via the container params.
   *
   * @param sectionId - The library section key (e.g. "1")
   * @param limit - Maximum number of items to request from the server
   * @returns The authenticated per-section recently-added URL
   */
  static getSectionRecentlyAddedUrl(sectionId: string, limit: number): string {
    // includeGuids=1 returns each item's external-id guids (tmdb://, imdb://)
    // so they can be matched reliably instead of by fuzzy title search.
    return this.buildUrl(
      [
        `library/sections/${encodeURIComponent(sectionId)}/recentlyAdded?includeGuids=1`,
        "X-Plex-Container-Start=0",
        `X-Plex-Container-Size=${limit}`,
      ].join("&")
    );
  }

  /**
   * Fetches the most recently-added movies from a single library section,
   * newest first.
   *
   * @param sectionId - The library section key (e.g. "1")
   * @param limit - Maximum number of movies to return
   * @returns The recently-added items for the section (empty when none)
   * @throws Error if the request fails
   */
  static async getRecentlyAddedMoviesForSection(
    sectionId: string,
    limit: number
  ): Promise<PlexLibraryItem[]> {
    try {
      const url = this.getSectionRecentlyAddedUrl(sectionId, limit);
      const response = await serverSideGet<PlexLibraryMetadata>(url);
      return response.data.MediaContainer.Metadata ?? [];
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Section Recently Added from Plex");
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

import { apiFetch } from "./apiClient";
import type {
  MediaIdentity,
  RequestMediaResult,
  DeleteMediaRequest,
  DeleteMediaResult,
} from "../state/seerr";

export class SeerrService {
  /**
   * Requests media (replaces the `requestMedia` callable). When `seasons` is
   * provided (TV season items only), the request is scoped to those seasons;
   * otherwise the API requests all seasons / the whole movie.
   */
  static async requestMedia(
    identity: MediaIdentity,
    seasons?: number[],
  ): Promise<RequestMediaResult> {
    return apiFetch<RequestMediaResult>(
      `/seerr/media/${identity.mediaType}/${identity.tmdbId}/requests`,
      { method: "POST", body: seasons ? JSON.stringify({ seasons }) : "{}" },
    );
  }

  /**
   * Deletes downloaded media files (replaces the `deleteSeerrMedia` callable).
   * When `seasons` is provided (TV season items only), the deletion is
   * season-scoped: the API unmonitors and deletes only those seasons' episodes.
   */
  static async deleteMedia(input: DeleteMediaRequest): Promise<DeleteMediaResult> {
    const query = new URLSearchParams({ purpose: input.purpose });
    if (input.libraryItemId !== undefined)
      query.set("libraryItemId", input.libraryItemId);
    if (input.removeLibraryItem !== undefined)
      query.set("removeLibraryItem", String(input.removeLibraryItem));
    if (input.seasons !== undefined && input.seasons.length > 0)
      query.set("seasons", input.seasons.join(","));
    return apiFetch<DeleteMediaResult>(
      `/seerr/media/${input.mediaType}/${input.tmdbId}/file?${query.toString()}`,
      { method: "DELETE" },
    );
  }
}
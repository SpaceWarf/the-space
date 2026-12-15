import { apiFetch } from "./apiClient";
import type {
  MediaIdentity,
  RequestMediaResult,
  DeleteMediaRequest,
  DeleteMediaResult,
} from "../state/seerr";

export class SeerrService {
  /** Requests media (replaces the `requestMedia` callable). */
  static async requestMedia(identity: MediaIdentity): Promise<RequestMediaResult> {
    return apiFetch<RequestMediaResult>(
      `/seerr/media/${identity.mediaType}/${identity.tmdbId}/requests`,
      { method: "POST", body: "{}" },
    );
  }

  /** Deletes downloaded media files (replaces the `deleteSeerrMedia` callable). */
  static async deleteMedia(input: DeleteMediaRequest): Promise<DeleteMediaResult> {
    const query = new URLSearchParams({ purpose: input.purpose });
    if (input.libraryItemId !== undefined)
      query.set("libraryItemId", input.libraryItemId);
    if (input.removeLibraryItem !== undefined)
      query.set("removeLibraryItem", String(input.removeLibraryItem));
    return apiFetch<DeleteMediaResult>(
      `/seerr/media/${input.mediaType}/${input.tmdbId}/file?${query.toString()}`,
      { method: "DELETE" },
    );
  }
}
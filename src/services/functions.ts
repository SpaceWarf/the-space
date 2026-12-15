import { apiFetch, apiFetchText } from "./apiClient";
import type { SeerrCatalogResult } from "../state/seerr";

export type GetMediaDataResponse = { seerr: SeerrCatalogResult };

/** Fetches the Seerr catalog (replaces the `getMediaDataV2` callable). */
export async function getMediaData(): Promise<{ data: GetMediaDataResponse }> {
  const data = await apiFetch<GetMediaDataResponse>("/seerr/media");
  return { data };
}

/** Fetches a Letterboxd member's RSS feed (replaces the `getLetterboxdRss` callable). */
export async function getLetterboxdRss(username: string): Promise<string> {
  return apiFetchText(`/letterboxd/${encodeURIComponent(username)}/rss`);
}
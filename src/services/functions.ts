import { apiFetch, apiFetchText } from "./apiClient";
import type { SeerrCatalogResult } from "../state/seerr";
import type { SonarrAvailabilityResult } from "../state/sonarr";

export type GetMediaDataResponse = { seerr: SeerrCatalogResult };

/** Fetches the Seerr catalog (replaces the `getMediaDataV2` callable). */
export async function getMediaData(): Promise<{ data: GetMediaDataResponse }> {
  const data = await apiFetch<GetMediaDataResponse>("/seerr/media");
  return { data };
}

/** Fetches per-season TV download availability from Sonarr (via the API proxy). */
export async function getSonarrAvailability(): Promise<SonarrAvailabilityResult> {
  const data = await apiFetch<{ sonarr: SonarrAvailabilityResult }>(
    "/sonarr/availability",
  );
  return data.sonarr;
}

/** Fetches a Letterboxd member's RSS feed (replaces the `getLetterboxdRss` callable). */
export async function getLetterboxdRss(username: string): Promise<string> {
  return apiFetchText(`/letterboxd/${encodeURIComponent(username)}/rss`);
}
import { getFunctions, httpsCallable } from "firebase/functions";
import type { JellyfinCatalogResult } from "../state/jellyfin";
import type { SeerrCatalogResult } from "../state/seerr";
export type GetMediaDataResponse = { jellyfin: JellyfinCatalogResult; seerr: SeerrCatalogResult };
export async function getMediaData(): Promise<{ data: GetMediaDataResponse }> {
  const response = await httpsCallable<Record<string, never>, GetMediaDataResponse>(getFunctions(), "getMediaDataV2")({});
  return { data: response.data };
}
export async function getLetterboxdRss(username: string): Promise<string> {
  const response = await httpsCallable<{ username: string }, string>(getFunctions(), "getLetterboxdRss")({ username });
  return response.data;
}

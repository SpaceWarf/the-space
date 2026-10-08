import { getFunctions, httpsCallable } from "firebase/functions";
import type { JellyfinCatalogResult } from "../state/jellyfin";
import type { RadarrMovie, RadarrQueueItem } from "../state/radarr";
import type { SonarrSeries, SonarrQueueItem } from "../state/sonarr";
import { RadarrService } from "./radarr";
import { SonarrService } from "./sonarr";

const functions = getFunctions();

export async function serverSideGet<T>(url: string): Promise<{ data: T }> {
  const callable = httpsCallable<{ url: string }, T>(
    functions,
    "serverSideGet"
  );

  try {
    const res = await callable({ url });
    return { data: res.data };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`serverSideGet: ${error.message}`);
    }
    throw new Error("serverSideGet: Unknown error occurred.");
  }
}

export async function serverSidePost<T>(
  url: string,
  body: unknown
): Promise<{ data: T }> {
  const callable = httpsCallable<{ url: string; body: unknown }, T>(
    functions,
    "serverSidePost"
  );

  try {
    const res = await callable({ url, body });
    return { data: res.data };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`serverSidePost: ${error.message}`);
    }
    throw new Error("serverSidePost: Unknown error occurred.");
  }
}

export async function serverSideDelete<T>(url: string): Promise<{ data: T }> {
  const callable = httpsCallable<{ url: string }, T>(
    functions,
    "serverSideDelete"
  );

  try {
    const res = await callable({ url });
    return { data: res.data };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`serverSideDelete: ${error.message}`);
    }
    throw new Error("serverSideDelete: Unknown error occurred.");
  }
}

/**
 * Request parameters for getMediaData function
 */
type GetMediaDataRequest = {
  radarrUrl: string;
  sonarrUrl: string;
  radarrQueueUrl: string;
  sonarrQueueUrl: string;
};

/**
 * Response data from getMediaData function
 */
export type GetMediaDataResponse = {
  jellyfin: JellyfinCatalogResult;
  radarr: RadarrMovie[];
  sonarr: SonarrSeries[];
  radarrQueue: RadarrQueueItem[];
  sonarrQueue: SonarrQueueItem[];
};

/**
 * Return type for getMediaData function
 */
type GetMediaDataResult = {
  data: GetMediaDataResponse;
};

/**
 * Queries Jellyfin, Radarr and Sonarr in parallel
 * and returns their data in a single response
 *
 * @returns Promise resolving to media data from all three services
 * @throws Error if the function call fails
 */
export async function getMediaData(): Promise<GetMediaDataResult> {
  const radarrUrl = RadarrService.getMoviesUrl();
  const sonarrUrl = SonarrService.getSeriesUrl();
  const radarrQueueUrl = RadarrService.getQueueUrl();
  const sonarrQueueUrl = SonarrService.getQueueUrl();

  const callable = httpsCallable<GetMediaDataRequest, GetMediaDataResponse>(
    functions,
    "getMediaDataV2"
  );

  try {
    const res = await callable({
      radarrUrl,
      sonarrUrl,
      radarrQueueUrl,
      sonarrQueueUrl,
    });
    return { data: res.data };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`getMediaData: ${error.message}`);
    }
    throw new Error("getMediaData: Unknown error occurred.");
  }
}

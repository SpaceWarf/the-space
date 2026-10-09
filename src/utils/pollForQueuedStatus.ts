import { DOWNLOAD_STATUS } from "../constants";
import type { DownloadStatus } from "../constants";
import type { GetMediaDataResponse } from "../services/functions";
import type { Item } from "../state/item";
import { getItemDownloadStatus, getMediaRequestState } from "./downloadStatus";

/** Default delay between polls, in milliseconds */
export const DEFAULT_POLL_INTERVAL_MS = 3000;
/** Default maximum number of poll attempts */
export const DEFAULT_MAX_POLLS = 3;

/**
 * Resolves after the provided number of milliseconds.
 *
 * @param ms - The delay in milliseconds
 * @returns A promise that resolves once the delay has elapsed
 */
function delay(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Derives the download status for an item from a media data response.
 *
 * @param item - The library item to evaluate
 * @param data - The latest media data response, or null when unavailable
 * @returns The derived download status, or null when it cannot be determined
 */
export function getStatusFromMediaData(
  item: Pick<Item, "tmdbId" | "mediaType" | "releaseDate" | "title">,
  data: GetMediaDataResponse | null
): DownloadStatus | null {
  if (!data) {
    return null;
  }
  return getItemDownloadStatus(
    item,
    data.seerr.items,
    data.jellyfin.items,
    data.jellyfin.error,
  );
}

/**
 * Determines whether a status means polling can stop. An item that has reached
 * the queue (or already has a file) no longer needs to be polled.
 *
 * @param status - The download status to check
 * @returns True when the status is terminal for polling purposes
 */
export function isQueuedOrDownloaded(status: DownloadStatus | null): boolean {
  return (
    status === DOWNLOAD_STATUS.QUEUED || status === DOWNLOAD_STATUS.DOWNLOADED
  );
}

/**
 * Options controlling the polling behaviour.
 */
export type PollForQueuedStatusOptions = {
  /** Delay between polls in milliseconds */
  intervalMs?: number;
  /** Maximum number of poll attempts */
  maxPolls?: number;
};

/**
 * Polls media data on a fixed interval until the item appears in the download
 * queue (or is downloaded), or until the maximum number of polls is reached.
 *
 * This should only be called once the item has been confirmed added to the
 * Seerr server, i.e. after the add request has resolved successfully.
 * The server grabs a release asynchronously after the add, so the item is
 * typically not in the queue immediately; polling lets the UI reflect the
 * "queued" status once the torrent is picked up.
 *
 * @param item - The library item being added
 * @param refresh - Refreshes media data and resolves with the latest response
 * @param options - Optional interval and attempt-count overrides
 * @returns A promise resolving to true if the item reached a queued/downloaded
 * status, or false if the polls were exhausted first
 */
export async function pollForQueuedStatus(
  item: Pick<Item, "tmdbId" | "mediaType" | "releaseDate" | "title">,
  refresh: () => Promise<GetMediaDataResponse | null>,
  options: PollForQueuedStatusOptions = {}
): Promise<boolean> {
  const {
    intervalMs = DEFAULT_POLL_INTERVAL_MS,
    maxPolls = DEFAULT_MAX_POLLS,
  } = options;

  for (let attempt = 0; attempt < maxPolls; attempt += 1) {
    await delay(intervalMs);
    const data: GetMediaDataResponse | null = await refresh();
    const status = getStatusFromMediaData(item, data);
    if (isQueuedOrDownloaded(status)) {
      return true;
    }
    const record = data?.seerr.items.find((media): boolean => media.tmdbId === item.tmdbId && media.mediaType === item.mediaType);
    if (["blocklisted", "failed", "declined"].includes(getMediaRequestState(record) ?? "")) return false;
  }
  return false;
}

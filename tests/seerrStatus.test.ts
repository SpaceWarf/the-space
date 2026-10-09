import { expect, test, vi } from "vitest";
import type { SeerrMedia } from "../src/state/seerr";
import { getItemDownloadStatus, canDeleteSeerrMedia, getMediaRequestState } from "../src/utils/downloadStatus";
import { pollForQueuedStatus } from "../src/utils/pollForQueuedStatus";
const item = { mediaType: "movie" as const, tmdbId: 123, title: "Example", releaseDate: "2020-01-01" };
const media: SeerrMedia = { ...item, id: 81, status: "processing", requests: [{ id: 1, status: "approved" }], downloads: [], seasons: [] };
test("tags distinguish missing processing media from download activity", (): void => {
  expect(getItemDownloadStatus(item, [media])).toBe("missing");
  expect(getItemDownloadStatus(item, [{ ...media, downloads: null }])).toBe("queued");
  expect(getItemDownloadStatus(item, [{ ...media, downloads: [{ status: "downloading", size: 100, sizeLeft: 50, seasonNumber: null, episodeNumber: null }] }])).toBe("queued");
  expect(getItemDownloadStatus(item, [{ ...media, status: "pending" }])).toBe("missing");
  for (const status of ["available", "partial"] as const) expect(getItemDownloadStatus(item, [{ ...media, status }])).toBe("downloaded");
  for (const status of ["unknown", "deleted", "blocklisted"] as const) expect(getItemDownloadStatus(item, [{ ...media, status, downloads: [{ status: "downloading", size: 100, sizeLeft: 50, seasonNumber: null, episodeNumber: null }] }])).toBeNull();
  expect(getItemDownloadStatus(item, [])).toBeNull();
});
test("newer retry state wins over an older failure regardless of array order", (): void => {
  expect(getMediaRequestState({ ...media, requests: [{ id: 2, status: "approved" }, { id: 1, status: "failed" }] })).toBe("processing");
});
test("polling is bounded when an approved request has not reached the queue", async (): Promise<void> => {
  vi.useFakeTimers();
  try {
    const refresh = vi.fn(async () => ({ seerr: { items: [{ ...media, status: "pending" as const }], error: null } }));
    const pending: Promise<boolean> = pollForQueuedStatus(item, refresh);
    await vi.advanceTimersByTimeAsync(9000);
    expect(await pending).toBe(false);
    expect(refresh).toHaveBeenCalledTimes(3);
  } finally { vi.useRealTimers(); }
});
test("future dates and stale deletion are explicit", (): void => {
  const future = { ...item, releaseDate: "2030-01-01" };
  expect(getItemDownloadStatus(future, [media], Date.UTC(2026, 0, 1))).toBe("unreleased");
  expect(getItemDownloadStatus(future, [{ ...media, status: "pending" }], Date.UTC(2026, 0, 1))).toBe("missing");
  expect(getItemDownloadStatus(future, [{ ...media, status: "available" }], Date.UTC(2026, 0, 1))).toBe("downloaded");
  for (const releaseDate of [null, "", "   "]) {
    const undated = { ...item, releaseDate };
    expect(getItemDownloadStatus(undated, [media])).toBe("unreleased");
    expect(getItemDownloadStatus(undated, [{ ...media, status: "pending" }])).toBe("missing");
    expect(getItemDownloadStatus(undated, [{ ...media, status: "available" }])).toBe("downloaded");
    expect(getItemDownloadStatus(undated, [{ ...media, status: "unknown" }])).toBeNull();
  }
  expect(getItemDownloadStatus({ ...item, releaseDate: "invalid" }, [media])).toBe("missing");
  expect(canDeleteSeerrMedia({ ...media, status: "available" }, "Unavailable")).toBe(false);
});
test("TV season tags follow Seerr's series status without episode checks", (): void => {
  const series = { ...item, mediaType: "tv" as const, seasonNumber: 2 };
  const record: SeerrMedia = { ...media, mediaType: "tv", status: "partial" };
  expect(getItemDownloadStatus(series, [record])).toBe("downloaded");
});
test("polling stops on a failed request without reporting queue success", async (): Promise<void> => {
  const refresh = vi.fn(async () => ({ seerr: { items: [{ ...media, status: "pending" as const, requests: [{ id: 1, status: "failed" as const }] }], error: null } }));
  expect(await pollForQueuedStatus(item, refresh, { intervalMs: 0 })).toBe(false);
  expect(refresh).toHaveBeenCalledTimes(1);
});

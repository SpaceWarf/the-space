import type { DownloadStatus } from "../constants";
import type { Item } from "../state/item";
import type { SeerrMedia } from "../state/seerr";
import type { JellyfinLibraryItem } from "../state/jellyfin";
import { findJellyfinItem } from "./jellyfinMatching";
export function getItemDownloadStatus(item: Pick<Item, "tmdbId" | "mediaType" | "title" | "releaseDate" | "seasonNumber" | "imdbId">, media: SeerrMedia[], jellyfin: JellyfinLibraryItem[] = [], jellyfinError: string | null = null, now: number = Date.now()): DownloadStatus | null {
  if (!jellyfinError && findJellyfinItem(item, jellyfin)) return "downloaded";
  const record: SeerrMedia | undefined = media.find((m: SeerrMedia): boolean => m.tmdbId === item.tmdbId && m.mediaType === item.mediaType);
  if (!record) return null;
  if (record.status === "available" || record.status === "partial") return "downloaded";
  if (record.status === "pending") return "missing";
  if (record.status !== "processing") return null;
  if (!item.releaseDate?.trim()) return "unreleased";
  const release: number = item.releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(item.releaseDate) ? Date.parse(`${item.releaseDate}T00:00:00Z`) : NaN;
  if (release > now) return "unreleased";
  return record.downloads?.length === 0 ? "missing" : "queued";
}
export function getMediaRequestState(media: SeerrMedia | undefined): "pending" | "processing" | "declined" | "failed" | "blocklisted" | null {
  if (!media) return null;
  if (media.status === "blocklisted") return "blocklisted";
  if (["available", "partial", "deleted"].includes(media.status)) return null;
  const request = media.requests.reduce<SeerrMedia["requests"][number] | undefined>((latest, candidate) => !latest || candidate.id > latest.id ? candidate : latest, undefined);
  if (request?.status === "failed" || request?.status === "declined") return request.status;
  if (request?.status === "pending" || media.status === "pending") return "pending";
  return media.status === "processing" ? "processing" : null;
}
export function canDeleteSeerrMedia(media: SeerrMedia | undefined, seerrError: string | null): boolean {
  return !seerrError && !!media && ["available", "partial", "processing"].includes(media.status);
}
export const DOWNLOAD_STATUS_LABELS: Record<DownloadStatus, string> = { downloaded: "Available", queued: "Processing", missing: "Missing", unreleased: "Unreleased" };

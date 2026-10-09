import type { MediaIdentity, SeerrMedia } from "../state/seerr";

export function getSeerrPlaybackId(identity: MediaIdentity, catalog: SeerrMedia[]): string | undefined {
  const record: SeerrMedia | undefined = catalog.find((media: SeerrMedia): boolean => media.tmdbId === identity.tmdbId && media.mediaType === identity.mediaType);
  if (!record || !["available", "partial"].includes(record.status)) return undefined;
  return record.jellyfinMediaId || record.jellyfinMediaId4k || undefined;
}

export function getRecentlyAddedMovies(catalog: SeerrMedia[], limit: number): SeerrMedia[] {
  return catalog.filter((media: SeerrMedia): boolean => media.mediaType === "movie" && !!getSeerrPlaybackId(media, [media]) && !!media.mediaAddedAt && Number.isFinite(Date.parse(media.mediaAddedAt)))
    .sort((a: SeerrMedia, b: SeerrMedia): number => Date.parse(b.mediaAddedAt!) - Date.parse(a.mediaAddedAt!))
    .slice(0, limit);
}

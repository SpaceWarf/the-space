import type { MediaIdentity, SeerrMedia } from "../state/seerr";

export function getSeerrPlaybackId(identity: MediaIdentity, catalog: SeerrMedia[]): string | undefined {
  const record: SeerrMedia | undefined = catalog.find((media: SeerrMedia): boolean => media.tmdbId === identity.tmdbId && media.mediaType === identity.mediaType);
  if (!record || !["available", "partial"].includes(record.status)) return undefined;
  return record.jellyfinMediaId || record.jellyfinMediaId4k || undefined;
}

/**
 * Selects the most recently added movies and TV shows from the Seerr catalog.
 *
 * TV entries are show-level records: Seerr tracks a show once (with its seasons
 * collapsed in `seasons`), never per episode, so this list is movie/TV
 * granular by construction — there are no episode-level entries to collapse.
 *
 * @param catalog - The full Seerr catalog
 * @param limit - Maximum number of entries to return (newest first)
 * @returns The selected records, newest first
 */
export function getRecentlyAddedMedia(catalog: SeerrMedia[], limit: number): SeerrMedia[] {
  return catalog.filter((media: SeerrMedia): boolean => !!getSeerrPlaybackId(media, [media]) && !!media.mediaAddedAt && Number.isFinite(Date.parse(media.mediaAddedAt)))
    .sort((a: SeerrMedia, b: SeerrMedia): number => Date.parse(b.mediaAddedAt!) - Date.parse(a.mediaAddedAt!))
    .slice(0, limit);
}

import type { PlexLibraryItem } from "../state/plex";

/**
 * External identifiers parsed from a Plex item's guids.
 */
interface PlexExternalIds {
  /** The TMDB id, when present in the item's guids */
  tmdbId?: number;
  /** The IMDb id (e.g. "tt0386676"), when present in the item's guids */
  imdbId?: string;
}

/**
 * Extracts TMDB and IMDb identifiers from a Plex item's guids.
 *
 * The modern Plex agent stores external ids in the `Guid[]` array (returned only
 * when the request includes `includeGuids=1`); the top-level `guid` is a
 * `plex://` identifier. Both are scanned so legacy `tmdb://`/`imdb://` top-level
 * guids are also handled.
 *
 * @param item - The Plex library item
 * @returns The parsed external ids (fields omitted when not found)
 */
export function extractPlexExternalIds(item: PlexLibraryItem): PlexExternalIds {
  const guidStrings = [
    item.guid ?? "",
    ...(item.Guid ?? []).map((entry) => entry.id),
  ];
  const joined = guidStrings.join(" ");

  const ids: PlexExternalIds = {};

  const tmdbMatch = joined.match(/tmdb:\/\/(\d+)/);
  if (tmdbMatch) {
    ids.tmdbId = Number.parseInt(tmdbMatch[1], 10);
  }

  const imdbMatch = joined.match(/imdb:\/\/(tt\d+)/);
  if (imdbMatch) {
    ids.imdbId = imdbMatch[1];
  }

  return ids;
}

/**
 * Returns a copy of the Plex item with its `tmdbId`/`imdbId` populated from its
 * guids when those fields are not already set. Used to enrich the raw Plex
 * library response so items can be matched by id.
 *
 * @param item - The Plex library item
 * @returns The item with external ids populated where available
 */
export function withPlexExternalIds(item: PlexLibraryItem): PlexLibraryItem {
  const ids = extractPlexExternalIds(item);
  return {
    ...item,
    tmdbId: item.tmdbId ?? ids.tmdbId,
    imdbId: item.imdbId ?? ids.imdbId,
  };
}

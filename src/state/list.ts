import type { DbItem } from "./db";
import type { TmdbEnrichedItem, TmdbGenre } from "./tmdb";

/**
 * Minimal metadata for an item in a list
 * Contains only the fields needed to display the item
 */
export interface ListItemMetadata {
  /** TMDB ID of the item */
  tmdbId: number;
  /** Poster image path */
  posterPath: string | null;
  /** Title of the item */
  title: string;
  /** Media type (movie or TV series) */
  mediaType: "movie" | "tv";
  /** Release date (for year display) */
  releaseDate: string | null;
  /** Runtime in minutes (for movies) */
  runtime?: number;
  /** Episode runtime in minutes (for TV series) */
  episodeRunTime?: number[];
  /** Genres */
  genres: TmdbGenre[];
  /** Rating (vote average) */
  voteAverage?: number | null;
  /** Season number (for TV series) */
  seasonNumber?: number;
}

/**
 * List interface
 * Represents a user-created list of items
 */
export interface List extends DbItem {
  /** User ID who owns this list */
  userId: string;
  /** Name of the list */
  name: string;
  /** Optional plain-text description of what the collection is for (018) */
  description?: string;
  /** Array of items with minimal metadata for display */
  items: ListItemMetadata[];
  /** Whether the list is pinned (shown at the top) */
  pinned?: boolean;
}

/**
 * Extracts minimal metadata from a TmdbEnrichedItem for storage in a list
 * Only includes optional fields if they are defined (not undefined)
 * @param enrichedItem The enriched item to extract metadata from
 * @returns Minimal metadata object without undefined values
 */
export function extractListItemMetadata(
  enrichedItem: TmdbEnrichedItem & { seasonNumber?: number }
): ListItemMetadata {
  const metadata: ListItemMetadata = {
    tmdbId: enrichedItem.tmdbId,
    posterPath: enrichedItem.posterPath,
    title: enrichedItem.title,
    mediaType: enrichedItem.mediaType,
    releaseDate: enrichedItem.releaseDate,
    genres: enrichedItem.genres,
  };

  // Only include optional fields if they are defined
  if (enrichedItem.runtime !== undefined) {
    metadata.runtime = enrichedItem.runtime;
  }
  if (enrichedItem.episodeRunTime !== undefined) {
    metadata.episodeRunTime = enrichedItem.episodeRunTime;
  }
  if (enrichedItem.voteAverage !== undefined && enrichedItem.voteAverage !== null) {
    metadata.voteAverage = enrichedItem.voteAverage;
  }
  if (enrichedItem.seasonNumber !== undefined) {
    metadata.seasonNumber = enrichedItem.seasonNumber;
  }

  return metadata;
}

/**
 * Minimal identity used to match an item across lists, rankings, and the
 * library: the TMDB id, the media type, and (for TV series) the season number.
 * Movies carry no seasonNumber.
 */
export interface ItemIdentity {
  /** TMDB ID of the item */
  tmdbId: number;
  /** Media type (movie or TV series) */
  mediaType: "movie" | "tv";
  /** Season number (for TV series) */
  seasonNumber?: number;
}

/**
 * Whether a list's stored item metadata represents the same item as the given
 * item identity. Movies match on tmdbId alone; TV series must also match the
 * seasonNumber (an undefined season means the whole show, which only matches
 * another whole-show entry).
 */
export function listItemMatchesItem(
  listItem: ListItemMetadata,
  item: ItemIdentity
): boolean {
  if (listItem.tmdbId !== item.tmdbId) {
    return false;
  }
  // For movies, tmdbId match is sufficient
  if (item.mediaType === "movie") {
    return true;
  }
  // For TV shows, must also match seasonNumber
  const listItemSeason = listItem.seasonNumber;
  const itemSeason = item.seasonNumber;

  // If both are undefined, they match (whole show)
  if (listItemSeason === undefined && itemSeason === undefined) {
    return true;
  }

  // If one is undefined and the other isn't, they don't match
  if (listItemSeason === undefined || itemSeason === undefined) {
    return false;
  }

  // Both have seasonNumber, compare them
  return listItemSeason === itemSeason;
}

/**
 * Finds the first stored metadata entry that represents the same item as the
 * given identity (movies match on tmdbId alone; TV series must also match the
 * seasonNumber). All identity matching routes through {@link listItemMatchesItem}
 * so the comparison semantics cannot drift between pages and hooks.
 *
 * @param entries - The stored metadata entries to search.
 * @param identity - The item identity to match.
 * @returns The matching metadata entry, or undefined when none matches.
 */
export function findListItemMetadata(
  entries: ListItemMetadata[],
  identity: ItemIdentity
): ListItemMetadata | undefined {
  return entries.find((entry) => listItemMatchesItem(entry, identity));
}

/**
 * Filters out every stored metadata entry that represents the same item as the
 * given identity (see {@link listItemMatchesItem} for the match rules).
 *
 * @param entries - The stored metadata entries to filter.
 * @param identity - The item identity to remove.
 * @returns A new array without the matching entries.
 */
export function filterOutListItemMetadata(
  entries: ListItemMetadata[],
  identity: ItemIdentity
): ListItemMetadata[] {
  return entries.filter((entry) => !listItemMatchesItem(entry, identity));
}

/**
 * Builds the composite lookup key used for identity maps (tmdbId; tmdbId +
 * seasonNumber for TV series). Defined once here so the key format cannot
 * drift between the library-items map and the ranking-detail memos.
 *
 * @param item - The item identity to key.
 * @returns A stable map key like "123" or "123-2".
 */
export function itemIdentityKey(item: ItemIdentity): string {
  return item.mediaType === "tv" && item.seasonNumber !== undefined
    ? `${item.tmdbId}-${item.seasonNumber}`
    : `${item.tmdbId}`;
}

/**
 * Builds the synthetic React key used for ranking items that are not (yet) in
 * the user's library. Defined once here so the key format cannot drift between
 * the ranking-detail memos, the read-only view, and the drag-drop hook.
 *
 * @param metadata - The stored metadata entry to key.
 * @returns A stable synthetic id like "ranking-item-123" or "ranking-item-123-s2".
 */
export function rankingItemId(metadata: {
  tmdbId: number;
  seasonNumber?: number;
}): string {
  return `ranking-item-${metadata.tmdbId}${metadata.seasonNumber !== undefined ? `-s${metadata.seasonNumber}` : ""}`;
}

/**
 * Converts ListItemMetadata to a minimal Item-like object for display
 * This allows reuse of existing Item-based components and filters
 */
export function listItemMetadataToDisplayItem(metadata: ListItemMetadata): {
  id: string;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  mediaType: "movie" | "tv";
  releaseDate: string | null;
  runtime?: number;
  episodeRunTime?: number[];
  genres: TmdbGenre[];
  voteAverage?: number | null;
  seasonNumber?: number;
  status: "to_watch";
} {
  const displayItem: {
    id: string;
    tmdbId: number;
    title: string;
    posterPath: string | null;
    mediaType: "movie" | "tv";
    releaseDate: string | null;
    runtime?: number;
    episodeRunTime?: number[];
    genres: TmdbGenre[];
    voteAverage?: number | null;
    seasonNumber?: number;
    status: "to_watch";
  } = {
    id: `list-item-${metadata.tmdbId}${metadata.seasonNumber !== undefined ? `-s${metadata.seasonNumber}` : ""}`,
    tmdbId: metadata.tmdbId,
    title: metadata.title,
    posterPath: metadata.posterPath,
    mediaType: metadata.mediaType,
    releaseDate: metadata.releaseDate,
    runtime: metadata.runtime,
    episodeRunTime: metadata.episodeRunTime,
    genres: metadata.genres,
    voteAverage: metadata.voteAverage,
    status: "to_watch",
  };
  
  // Include seasonNumber if it exists
  if (metadata.seasonNumber !== undefined) {
    displayItem.seasonNumber = metadata.seasonNumber;
  }
  
  return displayItem;
}

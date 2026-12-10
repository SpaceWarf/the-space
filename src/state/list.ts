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
 * Whether a list's stored item metadata represents the same item as the given
 * item identity. Movies match on tmdbId alone; TV series must also match the
 * seasonNumber (an undefined season means the whole show, which only matches
 * another whole-show entry).
 */
export function listItemMatchesItem(
  listItem: ListItemMetadata,
  item: { tmdbId: number; mediaType: "movie" | "tv"; seasonNumber?: number }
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

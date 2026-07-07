import type { Item } from "./item";
import { type ListItemMetadata, listItemMetadataToDisplayItem } from "./list";

/**
 * The minimal shape needed to visually render a media item (poster, title,
 * metadata, badges). Both a full library `Item` and a metadata-derived
 * placeholder satisfy this type, allowing display components to accept either.
 */
export type DisplayItem = Pick<
  Item,
  | "id"
  | "tmdbId"
  | "title"
  | "posterPath"
  | "mediaType"
  | "releaseDate"
  | "runtime"
  | "episodeRunTime"
  | "genres"
  | "status"
> &
  Partial<Pick<Item, "voteAverage" | "seasonNumber">>;

/**
 * Minimal identity used to compute a lookup key.
 */
type Keyable = {
  tmdbId: number;
  mediaType: "movie" | "tv";
  seasonNumber?: number;
};

/**
 * Builds a stable composite key for an item. TV shows include the season
 * number (so individual seasons are distinct); movies use the TMDB id alone.
 *
 * @param item - The item (or metadata) to key.
 * @returns A string key uniquely identifying the item within a user's library.
 */
export function getItemKey(item: Keyable): string {
  return item.mediaType === "tv" && item.seasonNumber !== undefined
    ? `${item.tmdbId}-${item.seasonNumber}`
    : `${item.tmdbId}`;
}

/**
 * Indexes a list of library items by their composite key for O(1) lookup.
 *
 * @param items - The user's library items.
 * @returns A map from composite key to library item.
 */
export function buildLibraryItemMap(items: Item[]): Map<string, Item> {
  const map = new Map<string, Item>();
  for (const item of items) {
    map.set(getItemKey(item), item);
  }
  return map;
}

/**
 * Resolves ranking/collection metadata to a display item, preferring the
 * user's full library item (with real watch status, runtime, etc.) when
 * present, and otherwise falling back to a metadata-derived placeholder.
 *
 * @param metadata - The stored item metadata.
 * @param libraryItemsMap - Library items indexed via {@link buildLibraryItemMap}.
 * @returns A renderable display item.
 */
export function enrichWithLibrary(
  metadata: ListItemMetadata,
  libraryItemsMap: Map<string, Item>
): DisplayItem {
  const libraryItem = libraryItemsMap.get(getItemKey(metadata));
  return libraryItem ?? listItemMetadataToDisplayItem(metadata);
}

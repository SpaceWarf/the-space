import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";

/**
 * Sort keys for client-side sorting of already-loaded discover results.
 * "default" preserves the list's intrinsic order (e.g. recently-added or
 * recommendation strength).
 */
export type ClientSortKey = "default" | "popularity" | "rating" | "newest";

/**
 * Builds the {@link import("../../../components/sort-menu").SortMenu} options for
 * a client-sorted discover tab. The "default" option carries a tab-specific
 * label (e.g. "Recently added", "Recommended").
 * @param defaultLabel - Label for the natural-order option
 * @returns Sort options in display order
 */
export function buildClientSortOptions(
  defaultLabel: string
): { id: ClientSortKey; label: string }[] {
  return [
    { id: "default", label: defaultLabel },
    { id: "popularity", label: "Popularity" },
    { id: "rating", label: "Rating" },
    { id: "newest", label: "Newest" },
  ];
}

/**
 * Returns a new array of discover results sorted by the given key. "default"
 * returns the results unchanged (preserving their intrinsic order).
 * @param results - The results to sort
 * @param sort - The sort key
 * @returns A sorted copy (or the original array for "default")
 */
export function sortDiscoverResults(
  results: TmdbDiscoverMovieResult[],
  sort: ClientSortKey
): TmdbDiscoverMovieResult[] {
  if (sort === "default") {
    return results;
  }

  const sorted = [...results];
  switch (sort) {
    case "popularity":
      sorted.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
      break;
    case "rating":
      sorted.sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0));
      break;
    case "newest":
      sorted.sort(
        (a, b) =>
          new Date(b.release_date || 0).getTime() -
          new Date(a.release_date || 0).getTime()
      );
      break;
  }
  return sorted;
}

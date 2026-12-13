import type { Item } from "../../state/item";
import type { LengthInterval, RatingFilter } from "./types";

/**
 * The shared meaning of the filter values the Library, List Detail, and Discover
 * pages use, in one place, so client-side filtering and TMDB query building
 * cannot drift. Pure functions only: no React, no data fetching.
 *
 * Boundary convention: runtime filters treat runtimes as whole minutes (the unit
 * TMDB and Jellyfin report). {@link runtimeInInterval} is the canonical
 * predicate; {@link lengthIntervalBounds} is its whole-minute projection for
 * building inclusive TMDB query ranges. tests/filterPredicates.test.ts pins the
 * two together across every interval boundary.
 */

/** Inclusive runtime bounds in whole minutes; null means unbounded. */
export interface IntervalBounds {
  start: number | null;
  end: number | null;
}

/**
 * The inclusive TMDB query bounds for each length interval, as whole minutes.
 * less_than_60 spans 0–59 (a runtime below 60), more_than_120 starts at 121
 * (a runtime above 120). Kept in lockstep with {@link runtimeInInterval} by
 * tests/filterPredicates.test.ts.
 */
const LENGTH_INTERVAL_BOUNDS: Record<LengthInterval, IntervalBounds> = {
  less_than_60: { start: 0, end: 59 },
  "60_90": { start: 60, end: 90 },
  "90_120": { start: 90, end: 120 },
  more_than_120: { start: 121, end: null },
};

/**
 * Whether a runtime (minutes) falls within a length interval. The canonical
 * predicate: the Library's filter derive, the Discover client filter, and the
 * TMDB query builder all agree with this function.
 * @param runtime - The runtime in minutes
 * @param interval - The length interval
 * @returns True if the runtime is within the interval
 */
export function runtimeInInterval(
  runtime: number,
  interval: LengthInterval
): boolean {
  switch (interval) {
    case "less_than_60":
      return runtime < 60;
    case "60_90":
      return runtime >= 60 && runtime <= 90;
    case "90_120":
      return runtime >= 90 && runtime <= 120;
    case "more_than_120":
      return runtime > 120;
  }
}

/**
 * The inclusive TMDB query bounds for a length interval (whole minutes).
 * @param interval - The length interval
 * @returns The start and end minutes (null = unbounded)
 */
export function lengthIntervalBounds(
  interval: LengthInterval
): IntervalBounds {
  return LENGTH_INTERVAL_BOUNDS[interval];
}

/**
 * The ten calendar years a decade filter spans (e.g. 1990 → 1990–1999).
 * @param decade - The start year of the decade
 * @returns The first and last year of the decade
 */
export function decadeYearRange(decade: number): {
  start: number;
  end: number;
} {
  return { start: decade, end: decade + 9 };
}

/**
 * Whether a release year satisfies the year/decade filter pair. An exact year
 * narrows within (and wins over) the decade; a decade spans its ten years.
 * @param releaseYear - The item's release year (may be NaN for unparseable dates)
 * @param decade - The selected decade, or null
 * @param year - The selected exact year, or null
 * @returns True if the year satisfies the filters
 */
export function releaseYearMatches(
  releaseYear: number,
  decade: number | null,
  year: number | null
): boolean {
  if (year !== null) {
    return releaseYear === year;
  }
  if (decade !== null) {
    const { start, end } = decadeYearRange(decade);
    return releaseYear >= start && releaseYear <= end;
  }
  return true;
}

/**
 * The minimum vote average a result must have for the rating filter.
 * @param filter - The rating filter value
 * @returns The minimum rating, or null when the filter is "all"
 */
export function ratingMinimum(filter: RatingFilter): number | null {
  if (filter === "all") {
    return null;
  }
  return Number.parseInt(filter, 10);
}

/**
 * Whether an item's genre ids satisfy the selection, OR-combined client-side
 * (the Library's genre filter and the Discover client tabs). The Movies/TV feed
 * tabs combine genres AND-style server-side — that is TMDB's /discover API
 * behavior and stays in the query builder, not here.
 * @param itemGenreIds - The item's genre ids
 * @param selectedGenreIds - The selected genre ids
 * @returns True if the item has at least one selected genre (or none are selected)
 */
export function matchesAnyGenre(
  itemGenreIds: number[],
  selectedGenreIds: number[]
): boolean {
  if (selectedGenreIds.length === 0) {
    return true;
  }
  return itemGenreIds.some((id) => selectedGenreIds.includes(id));
}

/**
 * Whether an item matches a search query. The query is split on whitespace
 * into tokens; the item matches when EVERY token is a case-insensitive
 * substring of at least one of its searchable fields: title, genre names,
 * director (movies) / creator (TV), and the release year. Multi-token queries
 * therefore AND across tokens (e.g. "action 1999" requires both), while a
 * single-token query behaves as a plain substring search (013).
 *
 * @param item - The library item to test
 * @param query - The raw search query text
 * @returns True when the item matches the query
 */
export function itemMatchesSearchQuery(item: Item, query: string): boolean {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return true;
  }

  const fields: string[] = [item.title];
  (item.genres ?? []).forEach((genre) => {
    fields.push(genre.name);
  });
  if (item.director) {
    fields.push(item.director);
  }
  if (item.creator) {
    fields.push(item.creator);
  }
  if (item.releaseDate) {
    const year = new Date(item.releaseDate).getFullYear();
    if (!Number.isNaN(year)) {
      fields.push(String(year));
    }
  }

  return tokens.every((token) =>
    fields.some((field) => field.toLowerCase().includes(token))
  );
}

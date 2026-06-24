import type { LengthInterval, YearInterval } from "../../../components/filters/types";
import type { DiscoverFilters } from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";

/**
 * Whether a release year falls within a given decade interval.
 * @param year - The release year
 * @param interval - The year interval
 * @returns True if the year is within the interval
 */
function yearInInterval(year: number, interval: YearInterval): boolean {
  switch (interval) {
    case "before_1940":
      return year <= 1939;
    case "1940s":
      return year >= 1940 && year <= 1949;
    case "1950s":
      return year >= 1950 && year <= 1959;
    case "1960s":
      return year >= 1960 && year <= 1969;
    case "1970s":
      return year >= 1970 && year <= 1979;
    case "1980s":
      return year >= 1980 && year <= 1989;
    case "1990s":
      return year >= 1990 && year <= 1999;
    case "2000s":
      return year >= 2000 && year <= 2009;
    case "2010s":
      return year >= 2010 && year <= 2019;
    case "2020s":
      return year >= 2020;
  }
}

/**
 * Whether a runtime (minutes) falls within a given length interval.
 * @param runtime - The runtime in minutes
 * @param interval - The length interval
 * @returns True if the runtime is within the interval
 */
function runtimeInInterval(runtime: number, interval: LengthInterval): boolean {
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
 * Applies the Discover filters to a single result client-side. Used for the
 * Letterboxd recommendations list, which is not fetched through TMDB discover.
 *
 * Note: the sort filter is intentionally ignored. Runtime/length is only
 * applied when the result carries a runtime (recommendation results usually do
 * not), so the length filter has no effect on recommendations.
 *
 * @param result - The TMDB result to test (may carry an optional runtime)
 * @param filters - The active Discover filters
 * @returns True if the result satisfies all applicable filters
 */
export function matchesDiscoverFilters(
  result: TmdbDiscoverMovieResult & { runtime?: number },
  filters: DiscoverFilters
): boolean {
  // Genre: TMDB AND-combines genres, so require every selected genre.
  if (
    filters.genreIds.length > 0 &&
    !filters.genreIds.every((genreId) => result.genre_ids.includes(genreId))
  ) {
    return false;
  }

  // Release year decade intervals.
  if (filters.yearIntervals.length > 0) {
    if (!result.release_date) {
      return false;
    }
    const year = Number.parseInt(result.release_date.slice(0, 4), 10);
    if (
      !Number.isFinite(year) ||
      !filters.yearIntervals.some((interval) => yearInInterval(year, interval))
    ) {
      return false;
    }
  }

  // Minimum rating.
  if (filters.ratingFilter !== "all") {
    const minRating = Number.parseInt(filters.ratingFilter, 10);
    if (result.vote_average < minRating) {
      return false;
    }
  }

  // Original language.
  if (
    filters.originalLanguage !== null &&
    result.original_language !== filters.originalLanguage
  ) {
    return false;
  }

  // Runtime length (only when runtime is known).
  if (filters.lengthIntervals.length > 0 && result.runtime !== undefined) {
    if (
      !filters.lengthIntervals.some((interval) =>
        runtimeInInterval(result.runtime ?? 0, interval)
      )
    ) {
      return false;
    }
  }

  return true;
}

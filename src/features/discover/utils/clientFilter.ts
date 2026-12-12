import type { LengthInterval } from "../../../components/filters/types";
import type { DiscoverFilters } from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";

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
  // Genre: OR-combined, matching the Library's client-side genre filter
  // (useLibraryFilters). The Movies/TV feed tabs still AND-combine genres
  // server-side, because that is TMDB's /discover API behavior and cannot be
  // changed without issuing one request per genre.
  if (
    filters.genreIds.length > 0 &&
    !filters.genreIds.some((genreId) => result.genre_ids.includes(genreId))
  ) {
    return false;
  }

  // Release year: an exact year, or the selected decade's ten-year span.
  if (filters.decade !== null || filters.year !== null) {
    if (!result.release_date) {
      return false;
    }
    const year = Number.parseInt(result.release_date.slice(0, 4), 10);
    if (!Number.isFinite(year)) {
      return false;
    }
    if (filters.year !== null) {
      if (year !== filters.year) {
        return false;
      }
    } else if (
      filters.decade === null ||
      year < filters.decade ||
      year > filters.decade + 9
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

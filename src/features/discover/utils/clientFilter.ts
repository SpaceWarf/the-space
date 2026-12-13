import {
  matchesAnyGenre,
  ratingMinimum,
  releaseYearMatches,
  runtimeInInterval,
} from "../../../components/filters/predicates";
import type { DiscoverFilters } from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";

/**
 * Applies the Discover filters to a single result client-side. Used for the
 * Letterboxd recommendations list and the Recently Added tab, which are not
 * fetched through TMDB discover.
 *
 * The filter semantics (decade span, rating minimum, length intervals, genre
 * combination) live in the shared predicates module, so this client-side filter
 * and the TMDB query builder cannot drift.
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
  // Genre: OR-combined, matching the Library's client-side genre filter.
  // The Movies/TV feed tabs still AND-combine genres server-side, because
  // that is TMDB's /discover API behavior and cannot be changed without
  // issuing one request per genre.
  if (!matchesAnyGenre(result.genre_ids, filters.genreIds)) {
    return false;
  }

  // Release year: an exact year, or the selected decade's ten-year span.
  if (filters.decade !== null || filters.year !== null) {
    if (!result.release_date) {
      return false;
    }
    const releaseYear = Number.parseInt(result.release_date.slice(0, 4), 10);
    if (!releaseYearMatches(releaseYear, filters.decade, filters.year)) {
      return false;
    }
  }

  // Minimum rating.
  const minRating = ratingMinimum(filters.ratingFilter);
  if (minRating !== null && result.vote_average < minRating) {
    return false;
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

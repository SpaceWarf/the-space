import { useContext, useMemo } from "react";
import {
  itemMatchesSearchQuery,
  matchesAnyGenre,
  ratingMinimum,
  releaseYearMatches,
  runtimeInInterval,
} from "../../../components/filters/predicates";
import { DataContext } from "../../../contexts/DataContext";
import type { Item } from "../../../state/item";
import type { LibraryFilterState } from "../../../state/library-filter";
import type { SeerrMedia } from "../../../state/seerr";
import { getItemDownloadStatus } from "../../../utils/downloadStatus";

/**
 * Pure derive function: filters and sorts library-shaped items according to
 * the shared filter model. Used by both the Library page and the List Detail
 * page, so the two pages can never drift in filter semantics.
 *
 * The previous Library and List Detail implementations differed microscopically
 * (search trim, rating falsy-vs-null check); this unifies them. The only
 * observable change is that the List Detail page now trims the search query
 * and treats a 90-minute runtime as inside the "60–90" interval (the Library,
 * TMDB query builder, and Discover client filter already did).
 *
 * @param items - The items to filter and sort
 * @param filters - The filter model
 * @param seerrMedia - The Seerr media list (for the download-status filter)
 * @returns The filtered and sorted items
 */
export function filterAndSortLibraryItems(
  items: Item[],
  filters: LibraryFilterState,
  seerrMedia: SeerrMedia[]
): Item[] {
  let filtered = [...items];

  // Search filter: case-insensitive token match over title, genre names,
  // director/creator, and release year (shared predicate, 013).
  if (filters.searchQuery.trim()) {
    filtered = filtered.filter((item) =>
      itemMatchesSearchQuery(item, filters.searchQuery)
    );
  }

  // Media type filter
  if (filters.mediaTypeFilter !== "all") {
    filtered = filtered.filter((item) => item.mediaType === filters.mediaTypeFilter);
  }

  // Length filter
  if (filters.lengthIntervals.length > 0) {
    filtered = filtered.filter((item) => {
      const runtime =
        item.mediaType === "movie" ? item.runtime : item.episodeRunTime?.[0];
      if (!runtime) {
        return false;
      }

      return filters.lengthIntervals.some((interval) =>
        runtimeInInterval(runtime, interval)
      );
    });
  }

  // Download status filter
  if (filters.downloadStatusFilter !== "all") {
    filtered = filtered.filter((item) => {
      const status = getItemDownloadStatus(
        item,
        seerrMedia,
      );
      // "none" matches items with no known acquisition availability.
      if (filters.downloadStatusFilter === "none") {
        return status === null;
      }
      return status === filters.downloadStatusFilter;
    });
  }

  // Director/Creator filter
  if (filters.director !== null) {
    filtered = filtered.filter((item) => {
      if (item.mediaType === "movie" && item.director) {
        return item.director === filters.director;
      } else if (item.mediaType === "tv" && item.creator) {
        return item.creator === filters.director;
      }
      return false;
    });
  }

  // Production company filter
  if (filters.productionCompany !== null) {
    filtered = filtered.filter((item) => {
      if (item.productionCompany) {
        return item.productionCompany === filters.productionCompany;
      }
      return false;
    });
  }

  // Production country filter (checks all production countries)
  if (filters.productionCountry) {
    const selectedCountry = filters.productionCountry.trim();
    if (selectedCountry) {
      filtered = filtered.filter((item) => {
        if (
          !item.productionCountries ||
          !Array.isArray(item.productionCountries) ||
          item.productionCountries.length === 0
        ) {
          return false;
        }
        // Check all production countries
        return item.productionCountries.some((country) => {
          if (!country) {
            return false;
          }
          if (country.name && typeof country.name === "string") {
            return country.name.trim() === selectedCountry;
          }
          return false;
        });
      });
    }
  }

  // Rating filter (shared predicate: minimum vote average)
  const minRating = ratingMinimum(filters.ratingFilter);
  if (minRating !== null) {
    filtered = filtered.filter((item) => {
      if (item.voteAverage !== null && item.voteAverage !== undefined) {
        return item.voteAverage >= minRating;
      }
      return false;
    });
  }

  // Genre filter (shared predicate: OR-combined client-side)
  if (filters.genreIds.length > 0) {
    filtered = filtered.filter((item) =>
      matchesAnyGenre(
        (item.genres ?? []).map((genre) => genre.id),
        filters.genreIds
      )
    );
  }

  // Decade/year filter (shared predicate: the year narrows within the decade)
  if (filters.decade !== null || filters.year !== null) {
    filtered = filtered.filter((item) => {
      if (!item.releaseDate) {
        return false;
      }
      const releaseYear = new Date(item.releaseDate).getFullYear();
      return releaseYearMatches(releaseYear, filters.decade, filters.year);
    });
  }

  // Sort
  filtered.sort((a, b) => {
    switch (filters.sort) {
      case "title_asc":
        return a.title.localeCompare(b.title);
      case "title_desc":
        return b.title.localeCompare(a.title);
      case "release_date_asc":
        return (
          new Date(a.releaseDate || 0).getTime() -
          new Date(b.releaseDate || 0).getTime()
        );
      case "release_date_desc":
        return (
          new Date(b.releaseDate || 0).getTime() -
          new Date(a.releaseDate || 0).getTime()
        );
      case "rating_asc":
        return (a.voteAverage || 0) - (b.voteAverage || 0);
      case "rating_desc":
        return (b.voteAverage || 0) - (a.voteAverage || 0);
      case "added_date_asc":
        return a.createdAt.getTime() - b.createdAt.getTime();
      case "added_date_desc":
        return b.createdAt.getTime() - a.createdAt.getTime();
      case "watched_date_asc": {
        // Items without a watched date sort last in both directions.
        const aMs = a.watchedAt?.getTime();
        const bMs = b.watchedAt?.getTime();
        if (aMs === undefined && bMs === undefined) {
          return 0;
        }
        if (aMs === undefined) {
          return 1;
        }
        if (bMs === undefined) {
          return -1;
        }
        return aMs - bMs;
      }
      case "watched_date_desc": {
        const aMs = a.watchedAt?.getTime();
        const bMs = b.watchedAt?.getTime();
        if (aMs === undefined && bMs === undefined) {
          return 0;
        }
        if (aMs === undefined) {
          return 1;
        }
        if (bMs === undefined) {
          return -1;
        }
        return bMs - aMs;
      }
      default:
        return 0;
    }
  });

  // Watched-date filter (seeded from the stats tab's chart click-through):
  // narrows to items whose watchedAt falls inside the range. Applied after
  // the sort so the sort order is preserved.
  if (filters.watchedFilter) {
    const { start, end } = filters.watchedFilter;
    const startMs = start.getTime();
    const endMs = end.getTime();
    filtered = filtered.filter((item) => {
      if (!item.watchedAt) {
        return false;
      }
      const watchedMs = item.watchedAt.getTime();
      return watchedMs >= startMs && watchedMs <= endMs;
    });
  }

  return filtered;
}

/**
 * Hook form of the derive function: reads seerrMedia from the data context and
 * memoizes the result. The Library and List Detail pages both consume this.
 *
 * @param items - The items to filter and sort
 * @param filters - The filter model
 * @returns The filtered and sorted items
 */
export function useLibraryFilters(
  items: Item[],
  filters: LibraryFilterState
): Item[] {
  const { seerrMedia } = useContext(DataContext);

  return useMemo(
    () => filterAndSortLibraryItems(items, filters, seerrMedia),
    [items, filters, seerrMedia]
  );
}

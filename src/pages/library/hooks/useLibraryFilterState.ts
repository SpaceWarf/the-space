import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { readPersisted, usePersistedState, writePersisted } from "../../../hooks";
import {
  formatWatchedParam,
  parseDecadeParam,
  parseWatchedParam,
  parseYearParam,
} from "../../../components/filters";
import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  WatchedDateFilter,
} from "../../../components/filters";
import type { GroupByMode } from "../../../components/view-controls";
import type { Item, ItemStatus } from "../../../state/item";
import type { SavedFilterSnapshot } from "../../../state/saved-filter";

type UseLibraryFilterStateProps = {
  items: Item[];
};

/**
 * Hook for managing filter, sort, and grouping state for the Library page
 */
export function useLibraryFilterState({ items }: UseLibraryFilterStateProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  // Filter and sort state - initialize from URL params
  const [searchQuery, setSearchQuery] = useState(
    searchParams.get("search") || ""
  );
  // Sort preference persists in localStorage; an explicit URL param (e.g. a
  // shared link) takes precedence over the stored value on load.
  const [sortOption, setSortOption] = useState<SortOption>(() => {
    const urlSort = searchParams.get("sort");
    if (urlSort) {
      return urlSort as SortOption;
    }
    return readPersisted<SortOption>("space.library.sort", "added_date_desc");
  });

  useEffect(() => {
    writePersisted("space.library.sort", sortOption);
  }, [sortOption]);
  // Grouping is a view preference (not a filter): persisted under its own
  // localStorage key, never read from the URL.
  const [groupBy, setGroupBy] = usePersistedState<GroupByMode>(
    "space.library.groupBy",
    "status"
  );
  const [mediaTypeFilter, setMediaTypeFilter] = useState<MediaTypeFilter>(
    (searchParams.get("mediaType") as MediaTypeFilter) || "all"
  );
  const [lengthIntervals, setLengthIntervals] = useState<LengthInterval[]>(
    () => {
      const lengthParam = searchParams.get("length");
      if (lengthParam) {
        return lengthParam
          .split(",")
          .filter((v: string): v is LengthInterval =>
            ["less_than_60", "60_90", "90_120", "more_than_120"].includes(v)
          );
      }
      return [];
    }
  );
  const [downloadStatusFilter, setDownloadStatusFilter] =
    useState<DownloadStatusFilter>(
      (searchParams.get("downloadStatus") as DownloadStatusFilter) || "all"
    );
  const [selectedDirector, setSelectedDirector] = useState<string | null>(
    () => {
      const directorParam = searchParams.get("director");
      return directorParam || null;
    }
  );
  const [selectedProductionCompany, setSelectedProductionCompany] = useState<
    string | null
  >(() => {
    const companyParam = searchParams.get("productionCompany");
    return companyParam || null;
  });
  const [selectedProductionCountry, setSelectedProductionCountry] = useState<
    string | null
  >(() => {
    const countryParam = searchParams.get("productionCountry");
    return countryParam || null;
  });
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>(
    (searchParams.get("rating") as RatingFilter) || "all"
  );
  const [selectedGenres, setSelectedGenres] = useState<number[]>(() => {
    const genresParam = searchParams.get("genres");
    if (genresParam) {
      return genresParam.split(",").map(Number);
    }
    return [];
  });
  // Decade/year filter: the decade is a single-select start year (1900–2020);
  // the year narrows to one of that decade's ten years.
  const decadeParam = parseDecadeParam(searchParams.get("decade"));
  const [decade, setDecade] = useState<number | null>(decadeParam);
  const [year, setYear] = useState<number | null>(() =>
    parseYearParam(searchParams.get("year"), decadeParam)
  );
  // Watched-date filter: seeded from the URL (e.g. a stats-tab chart click);
  // there is no filter-panel control for it, only the clearable banner.
  const [watchedFilter, setWatchedFilter] = useState<WatchedDateFilter | null>(
    () => parseWatchedParam(searchParams.get("watched"))
  );

  /**
   * Gets status filter from URL
   */
  const statusFilterFromUrl = (searchParams.get("status") as ItemStatus | null) || null;

  /**
   * Gets available directors from library items
   */
  const availableDirectors = useMemo(() => {
    const directorsAndCreators = items
      .map((item) => {
        if (item.mediaType === "movie" && item.director) {
          return item.director;
        } else if (item.mediaType === "tv" && item.creator) {
          return item.creator;
        }
        return null;
      })
      .filter((name): name is string => name !== undefined && name !== null);
    return Array.from(new Set(directorsAndCreators)).sort();
  }, [items]);

  /**
   * Gets available production companies from library items
   */
  const availableProductionCompanies = useMemo(() => {
    const companies = items
      .filter((item) => item.productionCompany)
      .map((item) => item.productionCompany as string)
      .filter(
        (company): company is string =>
          company !== undefined && company !== null
      );
    return Array.from(new Set(companies)).sort();
  }, [items]);

  /**
   * Gets available production countries from library items
   */
  const availableProductionCountries = useMemo(() => {
    const countries = items
      .filter((item) => item.productionCountries && Array.isArray(item.productionCountries) && item.productionCountries.length > 0)
      .flatMap((item) => {
        if (!item.productionCountries) {
          return [];
        }
        return item.productionCountries
          .map((country) => {
            // Handle both object format {name: string} and potential string format
            if (typeof country === "string") {
              return country;
            }
            if (country && typeof country === "object" && country.name && typeof country.name === "string") {
              return country.name;
            }
            return null;
          })
          .filter((name): name is string => name !== null && name !== undefined);
      });
    return Array.from(new Set(countries)).sort();
  }, [items]);

  /**
   * Gets available genres from library items
   */
  const availableGenres = useMemo(() => {
    const genreMap = new Map<number, string>();
    items.forEach((item) => {
      item.genres?.forEach((genre) => {
        if (!genreMap.has(genre.id)) {
          genreMap.set(genre.id, genre.name);
        }
      });
    });
    return Array.from(genreMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);

  /**
   * Checks if any filter is active (not at default state)
   */
  const hasActiveFilters = useMemo(() => {
    return (
      searchQuery.trim() !== "" ||
      mediaTypeFilter !== "all" ||
      lengthIntervals.length > 0 ||
      downloadStatusFilter !== "all" ||
      selectedDirector !== null ||
      selectedProductionCompany !== null ||
      selectedProductionCountry !== null ||
      ratingFilter !== "all" ||
      selectedGenres.length > 0 ||
      decade !== null ||
      watchedFilter !== null
    );
  }, [
    searchQuery,
    mediaTypeFilter,
    lengthIntervals,
    downloadStatusFilter,
    selectedDirector,
    selectedProductionCompany,
    selectedProductionCountry,
    ratingFilter,
    selectedGenres,
    decade,
    watchedFilter,
  ]);

  /**
   * Resets all filters to default state. Sort is intentionally excluded since
   * it is a standalone toolbar control rather than part of the filter panel.
   */
  const handleResetFilters = () => {
    setSearchQuery("");
    setMediaTypeFilter("all");
    setLengthIntervals([]);
    setDownloadStatusFilter("all");
    setSelectedDirector(null);
    setSelectedProductionCompany(null);
    setSelectedProductionCountry(null);
    setRatingFilter("all");
    setSelectedGenres([]);
    setDecade(null);
    setYear(null);
    setWatchedFilter(null);
  };

  /**
   * Snapshot of the current Library view state, for saving as a preset.
   * Includes the filter panel plus the toolbar's sort and grouping controls.
   */
  const currentFilterSnapshot: SavedFilterSnapshot = useMemo(
    () => ({
      searchQuery,
      mediaTypeFilter,
      lengthIntervals,
      downloadStatusFilter,
      director: selectedDirector,
      productionCompany: selectedProductionCompany,
      productionCountry: selectedProductionCountry,
      ratingFilter,
      genreIds: selectedGenres,
      decade,
      year,
      sort: sortOption,
      groupBy,
    }),
    [
      searchQuery,
      mediaTypeFilter,
      lengthIntervals,
      downloadStatusFilter,
      selectedDirector,
      selectedProductionCompany,
      selectedProductionCountry,
      ratingFilter,
      selectedGenres,
      decade,
      year,
      sortOption,
      groupBy,
    ]
  );

  /**
   * Applies a saved filter snapshot to the filter, sort, and grouping state.
   * The URL sync effect below mirrors the new state back into the URL.
   * Sort and grouping are optional on the snapshot: presets saved before
   * they were captured leave the current toolbar state untouched.
   */
  const applyFilterSnapshot = useCallback((snapshot: SavedFilterSnapshot) => {
    setSearchQuery(snapshot.searchQuery);
    setMediaTypeFilter(snapshot.mediaTypeFilter);
    setLengthIntervals(snapshot.lengthIntervals);
    setDownloadStatusFilter(snapshot.downloadStatusFilter);
    setSelectedDirector(snapshot.director);
    setSelectedProductionCompany(snapshot.productionCompany);
    setSelectedProductionCountry(snapshot.productionCountry);
    setRatingFilter(snapshot.ratingFilter);
    setSelectedGenres(snapshot.genreIds);
    // Legacy presets saved before the decade/year model carry neither field;
    // treat missing values as "no year filter".
    setDecade(snapshot.decade ?? null);
    setYear(snapshot.year ?? null);
    if (snapshot.sort !== undefined) {
      setSortOption(snapshot.sort);
    }
    if (snapshot.groupBy !== undefined) {
      setGroupBy(snapshot.groupBy);
    }
    // setGroupBy is a useState setter under the hood (stable identity); it is
    // listed only because the exhaustive-deps rule can't prove that through
    // the custom usePersistedState hook.
  }, [setGroupBy]);

  /**
   * Updates URL params when filters change
   */
  useEffect(() => {
    const params = new URLSearchParams();
    if (searchQuery) params.set("search", searchQuery);
    if (sortOption !== "added_date_desc") params.set("sort", sortOption);
    if (mediaTypeFilter !== "all") params.set("mediaType", mediaTypeFilter);
    if (statusFilterFromUrl) params.set("status", statusFilterFromUrl);
    if (lengthIntervals.length > 0)
      params.set("length", lengthIntervals.join(","));
    if (downloadStatusFilter !== "all")
      params.set("downloadStatus", downloadStatusFilter);
    if (selectedDirector) params.set("director", selectedDirector);
    if (selectedProductionCompany)
      params.set("productionCompany", selectedProductionCompany);
    if (selectedProductionCountry)
      params.set("productionCountry", selectedProductionCountry);
    if (ratingFilter !== "all") params.set("rating", ratingFilter);
    if (selectedGenres.length > 0)
      params.set("genres", selectedGenres.join(","));
    if (decade !== null) params.set("decade", String(decade));
    if (year !== null) params.set("year", String(year));
    if (watchedFilter !== null)
      params.set("watched", formatWatchedParam(watchedFilter));

    setSearchParams(params, { replace: true });
  }, [
    searchQuery,
    sortOption,
    mediaTypeFilter,
    statusFilterFromUrl,
    lengthIntervals,
    downloadStatusFilter,
    selectedDirector,
    selectedProductionCompany,
    selectedProductionCountry,
    ratingFilter,
    selectedGenres,
    decade,
    year,
    watchedFilter,
    setSearchParams,
  ]);

  return {
    searchQuery,
    setSearchQuery,
    sortOption,
    setSortOption,
    groupBy,
    setGroupBy,
    mediaTypeFilter,
    setMediaTypeFilter,
    lengthIntervals,
    setLengthIntervals,
    downloadStatusFilter,
    setDownloadStatusFilter,
    selectedDirector,
    setSelectedDirector,
    selectedProductionCompany,
    setSelectedProductionCompany,
    selectedProductionCountry,
    setSelectedProductionCountry,
    availableProductionCountries,
    ratingFilter,
    setRatingFilter,
    selectedGenres,
    setSelectedGenres,
    decade,
    setDecade,
    year,
    setYear,
    watchedFilter,
    setWatchedFilter,
    availableDirectors,
    availableProductionCompanies,
    availableGenres,
    hasActiveFilters,
    handleResetFilters,
    currentFilterSnapshot,
    applyFilterSnapshot,
    statusFilterFromUrl,
  };
}


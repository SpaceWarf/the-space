import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { readPersisted, usePersistedState, writePersisted } from "../../../hooks";
import {
  formatWatchedParam,
  hasAnyActiveFilter,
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

/** The valid runtime-interval values accepted in the `length` URL param. */
const LENGTH_INTERVAL_VALUES: readonly string[] = [
  "less_than_60",
  "60_90",
  "90_120",
  "more_than_120",
];

/**
 * Parses a comma-separated `length` URL param into validated length intervals.
 * Shared by the initial state and the URL-sync effect so both read it the
 * same way.
 */
function parseIntervalsParam(param: string | null): LengthInterval[] {
  if (!param) {
    return [];
  }
  return param
    .split(",")
    .filter((value: string): value is LengthInterval =>
      LENGTH_INTERVAL_VALUES.includes(value)
    );
}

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
    () => parseIntervalsParam(searchParams.get("length"))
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

  // Keep filter state in sync with URL changes that did not originate from this
  // hook — Back/Forward navigation (e.g. a stats-chart click-through landing on
  // /library) changes the URL without remounting the page. The first run is
  // skipped: the useState initializers above already read the mount-time URL,
  // and the persisted sort preference must survive a URL that carries no sort
  // param. Every setter is equality-guarded so values that already match the
  // URL bail out instead of ping-ponging with the URL-writing effect below.
  const lastSerializedParamsRef = useRef<string>(searchParams.toString());
  useEffect(() => {
    const serialized = searchParams.toString();
    if (lastSerializedParamsRef.current === serialized) {
      return;
    }
    lastSerializedParamsRef.current = serialized;

    const urlSearch = searchParams.get("search") || "";
    setSearchQuery((prev) => (prev === urlSearch ? prev : urlSearch));

    // Sort is only applied when the URL carries one: an absent sort param means
    // "fall back to the persisted preference", not "reset to default".
    const urlSort = searchParams.get("sort");
    if (urlSort !== null) {
      const nextSort = urlSort as SortOption;
      setSortOption((prev) => (prev === nextSort ? prev : nextSort));
    }

    const urlMediaType =
      (searchParams.get("mediaType") as MediaTypeFilter) || "all";
    setMediaTypeFilter((prev) => (prev === urlMediaType ? prev : urlMediaType));

    const nextLength = parseIntervalsParam(searchParams.get("length"));
    setLengthIntervals((prev) =>
      prev.join(",") === nextLength.join(",") ? prev : nextLength
    );

    const urlDownloadStatus =
      (searchParams.get("downloadStatus") as DownloadStatusFilter) || "all";
    setDownloadStatusFilter((prev) =>
      prev === urlDownloadStatus ? prev : urlDownloadStatus
    );

    const urlDirector = searchParams.get("director") || null;
    setSelectedDirector((prev) => (prev === urlDirector ? prev : urlDirector));

    const urlCompany = searchParams.get("productionCompany") || null;
    setSelectedProductionCompany((prev) =>
      prev === urlCompany ? prev : urlCompany
    );

    const urlCountry = searchParams.get("productionCountry") || null;
    setSelectedProductionCountry((prev) =>
      prev === urlCountry ? prev : urlCountry
    );

    const urlRating = (searchParams.get("rating") as RatingFilter) || "all";
    setRatingFilter((prev) => (prev === urlRating ? prev : urlRating));

    const genresParam = searchParams.get("genres");
    const nextGenres = genresParam ? genresParam.split(",").map(Number) : [];
    setSelectedGenres((prev) =>
      prev.join(",") === nextGenres.join(",") ? prev : nextGenres
    );

    const urlDecade = parseDecadeParam(searchParams.get("decade"));
    setDecade((prev) => (prev === urlDecade ? prev : urlDecade));
    setYear((prev) => {
      const urlYear = parseYearParam(searchParams.get("year"), urlDecade);
      return prev === urlYear ? prev : urlYear;
    });

    const urlWatched = parseWatchedParam(searchParams.get("watched"));
    setWatchedFilter((prev) => (prev === urlWatched ? prev : urlWatched));
  }, [
    searchParams,
    setSearchQuery,
    setSortOption,
    setMediaTypeFilter,
    setLengthIntervals,
    setDownloadStatusFilter,
    setSelectedDirector,
    setSelectedProductionCompany,
    setSelectedProductionCountry,
    setRatingFilter,
    setSelectedGenres,
    setDecade,
    setYear,
    setWatchedFilter,
  ]);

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
   * Checks if any filter is active (not at default state), using the shared
   * definition of filter activity (see hasAnyActiveFilter).
   */
  const hasActiveFilters = useMemo(() => {
    return hasAnyActiveFilter([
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
      watchedFilter,
    ]);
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
    year,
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
   * Updates URL params when filters change. Merges into the existing params
   * instead of rebuilding from scratch, so foreign/future params in the URL
   * survive filter changes.
   */
  useEffect(() => {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      // Sets the param when the filter is active, deletes it when not.
      const sync = (key: string, value: string | null) => {
        if (value !== null && value !== "") {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      };
      sync("search", searchQuery);
      sync("sort", sortOption !== "added_date_desc" ? sortOption : null);
      sync("mediaType", mediaTypeFilter !== "all" ? mediaTypeFilter : null);
      sync("status", statusFilterFromUrl);
      sync(
        "length",
        lengthIntervals.length > 0 ? lengthIntervals.join(",") : null
      );
      sync(
        "downloadStatus",
        downloadStatusFilter !== "all" ? downloadStatusFilter : null
      );
      sync("director", selectedDirector);
      sync("productionCompany", selectedProductionCompany);
      sync("productionCountry", selectedProductionCountry);
      sync("rating", ratingFilter !== "all" ? ratingFilter : null);
      sync(
        "genres",
        selectedGenres.length > 0 ? selectedGenres.join(",") : null
      );
      sync("decade", decade !== null ? String(decade) : null);
      sync("year", year !== null ? String(year) : null);
      sync(
        "watched",
        watchedFilter !== null ? formatWatchedParam(watchedFilter) : null
      );
      return params;
    }, { replace: true });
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


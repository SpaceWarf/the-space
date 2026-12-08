import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { readPersisted, usePersistedState, writePersisted } from "../../../hooks";
import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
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
  const [yearIntervals, setYearIntervals] = useState<YearInterval[]>(() => {
    const yearParam = searchParams.get("years");
    if (yearParam) {
      return yearParam
        .split(",")
        .filter((v: string): v is YearInterval =>
          [
            "before_1940",
            "1940s",
            "1950s",
            "1960s",
            "1970s",
            "1980s",
            "1990s",
            "2000s",
            "2010s",
            "2020s",
          ].includes(v)
        );
    }
    return [];
  });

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
      yearIntervals.length > 0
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
    yearIntervals,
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
    setYearIntervals([]);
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
      yearIntervals,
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
      yearIntervals,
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
    setYearIntervals(snapshot.yearIntervals);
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
    if (yearIntervals.length > 0) params.set("years", yearIntervals.join(","));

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
    yearIntervals,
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
    yearIntervals,
    setYearIntervals,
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


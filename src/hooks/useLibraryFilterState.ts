import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { hasAnyActiveFilter } from "../components/filters/activeFilters";
import type { SortOption } from "../components/filters/types";
import { isGroupByMode } from "../components/view-controls";
import type { GroupByMode } from "../components/view-controls";
import type { Item, ItemStatus } from "../state/item";
import type { LibraryFilterState } from "../state/library-filter";
import {
  applySnapshotToLibraryFilterState,
  parseLibraryFilterStateFromSearchParams,
  sameLibraryFilterState,
  serializeLibraryFilterStateToSearchParams,
  toSavedFilterSnapshot,
} from "../state/library-filter";
import type { SavedFilterSnapshot } from "../state/saved-filter";
import { readPersisted, writePersisted } from "./usePersistedState";

/**
 * Options for the useLibraryFilterState hook
 */
export type UseLibraryFilterStateOptions = {
  /** Items the available-filter options (directors, companies, countries, genres) derive from */
  items: Item[];
  /** Sort value treated as the default: not written to the URL, used when nothing is persisted */
  defaultSort: SortOption;
  /** localStorage key persisting the sort selection */
  sortStorageKey: string;
  /** localStorage key persisting the grouping mode */
  groupByStorageKey: string;
  /** Grouping mode used when nothing is persisted */
  defaultGroupBy: GroupByMode;
};

/**
 * Return shape of the useLibraryFilterState hook
 */
export type UseLibraryFilterStateResult = {
  /** The typed filter model (URL- and localStorage-backed) */
  filters: LibraryFilterState;
  /** Applies a partial update to the model (one URL write per change) */
  patch: (partial: Partial<LibraryFilterState>) => void;
  /** Resets every filter field to its default; sort and grouping are untouched */
  resetFilters: () => void;
  /** Director/creator names present in the items */
  availableDirectors: string[];
  /** Production company names present in the items */
  availableProductionCompanies: string[];
  /** Production country names present in the items */
  availableProductionCountries: string[];
  /** Genres present in the items */
  availableGenres: Array<{ id: number; name: string }>;
  /** Whether any filter field differs from its default */
  hasActiveFilters: boolean;
  /** Snapshot of the current view state, for saving as a preset */
  currentFilterSnapshot: SavedFilterSnapshot;
  /** Applies a saved snapshot to the model */
  applyFilterSnapshot: (snapshot: SavedFilterSnapshot) => void;
  /** The `status` URL param (a view hint, not a filter-panel field) */
  statusFilterFromUrl: ItemStatus | null;
};

/**
 * Owns the Library filter model: one typed state object ({@link
 * LibraryFilterState}) backed by the URL (filters, via react-router) and
 * localStorage (sort and grouping preferences). Shared by the Library page and
 * the List Detail page, which differ only in their sort default and storage
 * keys (passed as options).
 *
 * The model keeps two-way sync with the URL: filter changes write the managed
 * params (merged, so foreign params survive), and URL changes that did not
 * originate here — Back/Forward navigation, click-through links — flow back
 * into the model.
 */
export function useLibraryFilterState(
  options: UseLibraryFilterStateOptions
): UseLibraryFilterStateResult {
  const {
    items,
    defaultSort,
    sortStorageKey,
    groupByStorageKey,
    defaultGroupBy,
  } = options;
  const [searchParams, setSearchParams] = useSearchParams();

  // One model, initialized from the mount-time URL plus the persisted
  // sort/groupBy preferences. An explicit URL sort param takes precedence
  // over the stored value on load. A persisted grouping value that is not a
  // known mode (e.g. written by an older app version) falls back to the
  // page default instead of breaking the toolbar (013).
  const [filters, setFilters] = useState<LibraryFilterState>(() => {
    const persistedGroupBy: unknown = readPersisted(
      groupByStorageKey,
      defaultGroupBy
    );
    return parseLibraryFilterStateFromSearchParams(
      searchParams,
      readPersisted<SortOption>(sortStorageKey, defaultSort),
      isGroupByMode(persistedGroupBy) ? persistedGroupBy : defaultGroupBy
    );
  });

  // Sort and grouping are view preferences: persisted under their own
  // localStorage keys, never read from the URL (grouping is not URL-managed
  // at all; the sort fallback above covers the URL precedence).
  useEffect(() => {
    writePersisted(sortStorageKey, filters.sort);
  }, [sortStorageKey, filters.sort]);

  useEffect(() => {
    writePersisted(groupByStorageKey, filters.groupBy);
  }, [groupByStorageKey, filters.groupBy]);

  // Keep the model in sync with URL changes that did not originate from this
  // hook — Back/Forward navigation (e.g. a stats-chart click-through landing
  // on /library) changes the URL without remounting the page. The first run
  // is skipped: the useState initializer above already read the mount-time
  // URL. The reconcile is value-equality-guarded so a URL that already matches
  // the model bails out instead of ping-ponging with the writer below.
  const lastSerializedParamsRef = useRef<string>(searchParams.toString());
  useEffect(() => {
    const serialized = searchParams.toString();
    if (lastSerializedParamsRef.current === serialized) {
      return;
    }
    lastSerializedParamsRef.current = serialized;

    setFilters((prev) => {
      // An absent sort param means "keep the current sort", not "reset to
      // default": the persisted preference survives a URL with no sort param.
      const next = parseLibraryFilterStateFromSearchParams(
        searchParams,
        prev.sort,
        prev.groupBy
      );
      return sameLibraryFilterState(prev, next) ? prev : next;
    });
  }, [searchParams]);

  /**
   * Gets status filter from URL
   */
  const statusFilterFromUrl =
    (searchParams.get("status") as ItemStatus | null) || null;

  /**
   * Gets available directors from the items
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
   * Gets available production companies from the items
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
   * Gets available production countries from the items
   */
  const availableProductionCountries = useMemo(() => {
    const countries = items
      .filter(
        (item) =>
          item.productionCountries &&
          Array.isArray(item.productionCountries) &&
          item.productionCountries.length > 0
      )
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
            if (
              country &&
              typeof country === "object" &&
              country.name &&
              typeof country.name === "string"
            ) {
              return country.name;
            }
            return null;
          })
          .filter((name): name is string => name !== null && name !== undefined);
      });
    return Array.from(new Set(countries)).sort();
  }, [items]);

  /**
   * Gets available genres from the items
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
   * definition of filter activity (see hasAnyActiveFilter). Sort and grouping
   * are toolbar controls, not filters, and are excluded.
   */
  const hasActiveFilters = useMemo(() => {
    return hasAnyActiveFilter([
      filters.searchQuery,
      filters.mediaTypeFilter,
      filters.lengthIntervals,
      filters.downloadStatusFilter,
      filters.director,
      filters.productionCompany,
      filters.productionCountry,
      filters.ratingFilter,
      filters.genreIds,
      filters.decade,
      filters.year,
      filters.watchedFilter,
    ]);
  }, [filters]);

  /**
   * Applies a partial update to the model. One call = one URL write (the
   * writer effect below batches by the model's identity).
   */
  const patch = useCallback((partial: Partial<LibraryFilterState>) => {
    setFilters((prev) => ({ ...prev, ...partial }));
  }, []);

  /**
   * Resets all filters to default state. Sort and grouping are intentionally
   * excluded since they are standalone toolbar controls rather than part of
   * the filter panel.
   */
  const resetFilters = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      searchQuery: "",
      mediaTypeFilter: "all",
      lengthIntervals: [],
      downloadStatusFilter: "all",
      director: null,
      productionCompany: null,
      productionCountry: null,
      ratingFilter: "all",
      genreIds: [],
      decade: null,
      year: null,
      watchedFilter: null,
    }));
  }, []);

  /**
   * Snapshot of the current view state, for saving as a preset. Includes the
   * filter panel plus the toolbar's sort and grouping controls.
   */
  const currentFilterSnapshot: SavedFilterSnapshot = useMemo(
    () => toSavedFilterSnapshot(filters),
    [filters]
  );

  /**
   * Applies a saved filter snapshot to the model. The URL sync effect mirrors
   * the new state back into the URL. Legacy presets missing sort/groupBy leave
   * the current toolbar state untouched (see the mapper).
   */
  const applyFilterSnapshot = useCallback((snapshot: SavedFilterSnapshot) => {
    setFilters((prev) => applySnapshotToLibraryFilterState(prev, snapshot));
  }, []);

  /**
   * Updates URL params when the model changes. Merges into the existing params
   * instead of rebuilding from scratch, so foreign/future params in the URL
   * survive filter changes.
   */
  useEffect(() => {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      serializeLibraryFilterStateToSearchParams(
        params,
        filters,
        defaultSort,
        statusFilterFromUrl
      );
      return params;
    }, { replace: true });
  }, [filters, defaultSort, statusFilterFromUrl, setSearchParams]);

  return {
    filters,
    patch,
    resetFilters,
    availableDirectors,
    availableProductionCompanies,
    availableProductionCountries,
    availableGenres,
    hasActiveFilters,
    currentFilterSnapshot,
    applyFilterSnapshot,
    statusFilterFromUrl,
  };
}

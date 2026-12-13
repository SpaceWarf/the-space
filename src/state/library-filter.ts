import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  WatchedDateFilter,
} from "../components/filters/types";
import {
  formatWatchedParam,
  parseDecadeParam,
  parseWatchedParam,
  parseYearParam,
} from "../components/filters/utils";
import { isGroupByMode } from "../components/view-controls";
import type { GroupByMode } from "../components/view-controls";
import type { ItemStatus } from "./item";
import type { SavedFilterSnapshot } from "./saved-filter";

/**
 * The single typed filter model shared by the Library and List Detail pages.
 *
 * Field names match {@link SavedFilterSnapshot} one-for-one so saved-filter
 * presets map without renaming (Firestore documents keep their shape). The
 * model adds the fields a preset never carries: the URL-only watched-date
 * filter, plus required sort/groupBy (presets keep those optional so legacy
 * documents without them still apply).
 */
export interface LibraryFilterState {
  /** Search query text */
  searchQuery: string;
  /** Media type filter */
  mediaTypeFilter: MediaTypeFilter;
  /** Selected runtime-length intervals */
  lengthIntervals: LengthInterval[];
  /** Download status filter */
  downloadStatusFilter: DownloadStatusFilter;
  /** Selected director or TV creator name */
  director: string | null;
  /** Selected production company name */
  productionCompany: string | null;
  /** Selected production country name */
  productionCountry: string | null;
  /** Minimum rating filter */
  ratingFilter: RatingFilter;
  /** Selected genre ids */
  genreIds: number[];
  /** Selected decade start year (null = any decade) */
  decade: number | null;
  /** Selected exact release year within the decade (null = any year) */
  year: number | null;
  /** Watched-date range filter (URL-only; never part of a saved preset) */
  watchedFilter: WatchedDateFilter | null;
  /** Toolbar sort selection */
  sort: SortOption;
  /** Toolbar grouping mode */
  groupBy: GroupByMode;
}

/** The valid runtime-interval values accepted in the `length` URL param. */
const LENGTH_INTERVAL_VALUES: readonly string[] = [
  "less_than_60",
  "60_90",
  "90_120",
  "more_than_120",
];

/**
 * Parses a comma-separated `length` URL param into validated length intervals.
 * @param param - The raw param value (null when absent)
 * @returns The validated intervals in URL order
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
 * Parses the download status URL param, mapping the legacy "fetching" value to
 * its replacement "queued" and rejecting anything unknown as "all".
 * @param value - The raw param value (null when absent)
 * @returns The validated download status filter
 */
function parseDownloadStatusParam(value: string | null): DownloadStatusFilter {
  if (value === "fetching") {
    return "queued";
  }
  if (
    value === "downloaded" ||
    value === "queued" ||
    value === "missing" ||
    value === "unreleased" ||
    value === "none"
  ) {
    return value;
  }
  return "all";
}

/**
 * Builds the filter model from URL search params.
 *
 * `sortFallback` is the sort value used when the URL carries no `sort` param
 * (the persisted preference, or the page default on a fresh visit); an absent
 * sort param means "keep the current sort", not "reset to default". `groupBy`
 * seeds the view-only grouping field — grouping is never read from the URL.
 *
 * @param searchParams - The router's search params
 * @param sortFallback - Sort value to use when the URL has no sort param
 * @param groupBy - Grouping mode for the model (persisted preference)
 * @returns The filter model
 */
export function parseLibraryFilterStateFromSearchParams(
  searchParams: URLSearchParams,
  sortFallback: SortOption,
  groupBy: GroupByMode
): LibraryFilterState {
  const decadeParam = parseDecadeParam(searchParams.get("decade"));
  const genresParam = searchParams.get("genres");
  const urlSort = searchParams.get("sort");
  return {
    searchQuery: searchParams.get("search") || "",
    mediaTypeFilter:
      (searchParams.get("mediaType") as MediaTypeFilter) || "all",
    lengthIntervals: parseIntervalsParam(searchParams.get("length")),
    downloadStatusFilter: parseDownloadStatusParam(
      searchParams.get("downloadStatus")
    ),
    director: searchParams.get("director") || null,
    productionCompany: searchParams.get("productionCompany") || null,
    productionCountry: searchParams.get("productionCountry") || null,
    ratingFilter: (searchParams.get("rating") as RatingFilter) || "all",
    genreIds: genresParam ? genresParam.split(",").map(Number) : [],
    decade: decadeParam,
    year: parseYearParam(searchParams.get("year"), decadeParam),
    watchedFilter: parseWatchedParam(searchParams.get("watched")),
    sort: urlSort ? (urlSort as SortOption) : sortFallback,
    groupBy,
  };
}

/**
 * Writes the model's URL-managed fields into `params`, merged in place so
 * foreign/future params in the URL survive. The `sort` param is only written
 * when the sort differs from the page's default; `statusFilter` is passed
 * through untouched (it is a view hint, not a filter-panel field).
 *
 * @param params - The params object to mutate
 * @param filters - The filter model
 * @param defaultSort - The page's default sort (not written to the URL)
 * @param statusFilter - The `status` URL param value, passed through
 */
export function serializeLibraryFilterStateToSearchParams(
  params: URLSearchParams,
  filters: LibraryFilterState,
  defaultSort: SortOption,
  statusFilter: ItemStatus | null
): void {
  // Sets the param when the filter is active, deletes it when not.
  const sync = (key: string, value: string | null): void => {
    if (value !== null && value !== "") {
      params.set(key, value);
    } else {
      params.delete(key);
    }
  };
  sync("search", filters.searchQuery);
  sync("sort", filters.sort !== defaultSort ? filters.sort : null);
  sync(
    "mediaType",
    filters.mediaTypeFilter !== "all" ? filters.mediaTypeFilter : null
  );
  sync("status", statusFilter);
  sync(
    "length",
    filters.lengthIntervals.length > 0
      ? filters.lengthIntervals.join(",")
      : null
  );
  sync(
    "downloadStatus",
    filters.downloadStatusFilter !== "all"
      ? filters.downloadStatusFilter
      : null
  );
  sync("director", filters.director);
  sync("productionCompany", filters.productionCompany);
  sync("productionCountry", filters.productionCountry);
  sync(
    "rating",
    filters.ratingFilter !== "all" ? filters.ratingFilter : null
  );
  sync(
    "genres",
    filters.genreIds.length > 0 ? filters.genreIds.join(",") : null
  );
  sync("decade", filters.decade !== null ? String(filters.decade) : null);
  sync("year", filters.year !== null ? String(filters.year) : null);
  sync(
    "watched",
    filters.watchedFilter !== null
      ? formatWatchedParam(filters.watchedFilter)
      : null
  );
}

/**
 * Whether two watched-date filters are the same (null-aware, timestamp compare).
 * @param a - The first filter
 * @param b - The second filter
 * @returns True when both are null or describe the same range
 */
function sameWatchedFilter(
  a: WatchedDateFilter | null,
  b: WatchedDateFilter | null
): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  return a.start.getTime() === b.start.getTime() && a.end.getTime() === b.end.getTime();
}

/**
 * Value equality for two filter models: arrays compare by content, the
 * watched filter by its timestamps. Used to keep the URL-sync effect from
 * churning state identity when the URL already matches the model.
 *
 * @param a - The first model
 * @param b - The second model
 * @returns True when every field is equal
 */
export function sameLibraryFilterState(
  a: LibraryFilterState,
  b: LibraryFilterState
): boolean {
  return (
    a.searchQuery === b.searchQuery &&
    a.mediaTypeFilter === b.mediaTypeFilter &&
    a.lengthIntervals.join(",") === b.lengthIntervals.join(",") &&
    a.downloadStatusFilter === b.downloadStatusFilter &&
    a.director === b.director &&
    a.productionCompany === b.productionCompany &&
    a.productionCountry === b.productionCountry &&
    a.ratingFilter === b.ratingFilter &&
    a.genreIds.join(",") === b.genreIds.join(",") &&
    a.decade === b.decade &&
    a.year === b.year &&
    sameWatchedFilter(a.watchedFilter, b.watchedFilter) &&
    a.sort === b.sort &&
    a.groupBy === b.groupBy
  );
}

/**
 * Maps the model to its Firestore snapshot shape (drops the URL-only watched
 * filter; keeps the snapshot's optional decade/year/sort/groupBy fields).
 *
 * @param filters - The filter model
 * @returns The snapshot to persist as a saved filter
 */
export function toSavedFilterSnapshot(
  filters: LibraryFilterState
): SavedFilterSnapshot {
  return {
    searchQuery: filters.searchQuery,
    mediaTypeFilter: filters.mediaTypeFilter,
    lengthIntervals: filters.lengthIntervals,
    downloadStatusFilter: filters.downloadStatusFilter,
    director: filters.director,
    productionCompany: filters.productionCompany,
    productionCountry: filters.productionCountry,
    ratingFilter: filters.ratingFilter,
    genreIds: filters.genreIds,
    decade: filters.decade,
    year: filters.year,
    sort: filters.sort,
    groupBy: filters.groupBy,
  };
}

/**
 * Folds a saved snapshot into the current model. Legacy presets saved before
 * the decade/year/sort/groupBy model existed carry those fields as undefined:
 * missing decade/year become "no year filter", missing sort/groupBy leave the
 * current toolbar state untouched. The watched filter is never part of a
 * preset, so it is left as-is.
 *
 * @param prev - The current model
 * @param snapshot - The saved snapshot to apply
 * @returns The updated model
 */
export function applySnapshotToLibraryFilterState(
  prev: LibraryFilterState,
  snapshot: SavedFilterSnapshot
): LibraryFilterState {
  return {
    ...prev,
    searchQuery: snapshot.searchQuery,
    mediaTypeFilter: snapshot.mediaTypeFilter,
    lengthIntervals: snapshot.lengthIntervals,
    downloadStatusFilter: snapshot.downloadStatusFilter,
    director: snapshot.director,
    productionCompany: snapshot.productionCompany,
    productionCountry: snapshot.productionCountry,
    ratingFilter: snapshot.ratingFilter,
    genreIds: snapshot.genreIds,
    decade: snapshot.decade ?? null,
    year: snapshot.year ?? null,
    ...(snapshot.sort !== undefined ? { sort: snapshot.sort } : {}),
    ...(isGroupByMode(snapshot.groupBy)
      ? { groupBy: snapshot.groupBy }
      : {}),
  };
}

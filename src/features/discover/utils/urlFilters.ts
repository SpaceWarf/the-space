import {
  parseDecadeParam,
  parseYearParam,
} from "../../../components/filters";
import type {
  LengthInterval,
  RatingFilter,
} from "../../../components/filters/types";
import type { DiscoverTag } from "../../../state/discover";

/**
 * The Discover filter fields that the URL carries. Sort is deliberately
 * excluded: it is a view preference persisted to localStorage (like the
 * Library's grouping), not a shareable filter value.
 */
export type DiscoverUrlFilters = {
  genreIds: number[];
  decade: number | null;
  year: number | null;
  ratingFilter: RatingFilter;
  lengthIntervals: LengthInterval[];
  originalLanguage: string | null;
  cast: DiscoverTag[];
};

/** The valid runtime-interval values accepted in the `length` URL param. */
const LENGTH_INTERVAL_VALUES: readonly string[] = [
  "less_than_60",
  "60_90",
  "90_120",
  "more_than_120",
];

/**
 * Whether an unknown value is a well-formed DiscoverTag (id + name).
 * @param value - The value to test
 * @returns True if the value is a DiscoverTag
 */
function isDiscoverTag(value: unknown): value is DiscoverTag {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<DiscoverTag>;
  return (
    typeof candidate.id === "number" && typeof candidate.name === "string"
  );
}

/**
 * Parses a comma-separated `length` URL param into validated length intervals.
 * @param param - The raw `length` param value
 * @returns The validated intervals (empty when absent or invalid)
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
 * Parses a JSON-encoded `cast` URL param into tags. Malformed values yield an
 * empty selection rather than throwing (a hand-edited or truncated share link
 * should degrade, not crash the page).
 * @param param - The raw `cast` param value
 * @returns The parsed tags (empty when absent or invalid)
 */
function parseCastParam(param: string | null): DiscoverTag[] {
  if (!param) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(param);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isDiscoverTag);
  } catch {
    return [];
  }
}

/**
 * Parses the Discover filter params out of a URL's search params. The decade
 * and year follow the same model as the Library: the year narrows within the
 * decade, so a year without a valid decade is ignored.
 * @param params - The URL's search params
 * @returns The seven filter fields (sort is not carried by the URL)
 */
export function parseDiscoverFiltersFromParams(
  params: URLSearchParams
): DiscoverUrlFilters {
  const genresParam = params.get("genres");
  const decade = parseDecadeParam(params.get("decade"));
  const year = parseYearParam(params.get("year"), decade);
  const ratingParam = params.get("rating");

  return {
    genreIds: genresParam ? genresParam.split(",").map(Number) : [],
    decade,
    year,
    ratingFilter: (ratingParam as RatingFilter) || "all",
    lengthIntervals: parseIntervalsParam(params.get("length")),
    originalLanguage: params.get("language") || null,
    cast: parseCastParam(params.get("cast")),
  };
}

/**
 * Writes the Discover filter fields into a URL's search params: sets each param
 * when the filter is active, deletes it when not. Foreign params in the URL
 * (e.g. `tab`) are left untouched.
 * @param params - The URL's search params to mutate
 * @param filters - The filter fields to write
 */
export function writeDiscoverFiltersToParams(
  params: URLSearchParams,
  filters: DiscoverUrlFilters
): void {
  const sync = (key: string, value: string | null): void => {
    if (value !== null && value !== "") {
      params.set(key, value);
    } else {
      params.delete(key);
    }
  };

  sync(
    "genres",
    filters.genreIds.length > 0 ? filters.genreIds.join(",") : null
  );
  sync("decade", filters.decade !== null ? String(filters.decade) : null);
  sync("year", filters.year !== null ? String(filters.year) : null);
  sync(
    "rating",
    filters.ratingFilter !== "all" ? filters.ratingFilter : null
  );
  sync(
    "length",
    filters.lengthIntervals.length > 0
      ? filters.lengthIntervals.join(",")
      : null
  );
  sync("language", filters.originalLanguage);
  sync(
    "cast",
    filters.cast.length > 0 ? JSON.stringify(filters.cast) : null
  );
}

/**
 * Serializes the seven filter fields to a canonical query string, for
 * equality-comparing two filter states without reference identity.
 * @param filters - The filter fields to serialize
 * @returns The canonical query string
 */
export function discoverFiltersToQueryString(
  filters: DiscoverUrlFilters
): string {
  const params = new URLSearchParams();
  writeDiscoverFiltersToParams(params, filters);
  return params.toString();
}
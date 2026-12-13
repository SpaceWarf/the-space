import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  WatchedDateFilter,
} from "./types";

/**
 * Gets sort option label
 */
export function getSortLabel(option: SortOption): string {
  switch (option) {
    case "title_asc":
      return "Title (A-Z)";
    case "title_desc":
      return "Title (Z-A)";
    case "release_date_desc":
      return "Release Date (Newest)";
    case "release_date_asc":
      return "Release Date (Oldest)";
    case "rating_desc":
      return "Rating (Highest)";
    case "rating_asc":
      return "Rating (Lowest)";
    case "added_date_desc":
      return "Added Date (Newest)";
    case "added_date_asc":
      return "Added Date (Oldest)";
    case "watched_date_desc":
      return "Watched Date (Newest)";
    case "watched_date_asc":
      return "Watched Date (Oldest)";
  }
}

/**
 * All library sort options in display order.
 */
export const SORT_OPTIONS: SortOption[] = [
  "title_asc",
  "title_desc",
  "release_date_desc",
  "release_date_asc",
  "rating_desc",
  "rating_asc",
  "added_date_desc",
  "added_date_asc",
  "watched_date_desc",
  "watched_date_asc",
];

/**
 * Sort options pre-shaped as {@link SortMenu} entries ({ id, label }).
 * Used by browse toolbars that render a standalone sort selector.
 */
export const SORT_MENU_OPTIONS: { id: SortOption; label: string }[] =
  SORT_OPTIONS.map((id) => ({ id, label: getSortLabel(id) }));

/**
 * Gets media type label
 */
export function getMediaTypeLabel(filter: MediaTypeFilter): string {
  switch (filter) {
    case "all":
      return "All Types";
    case "movie":
      return "Movies";
    case "tv":
      return "TV Series";
  }
}

/**
 * Gets length interval label
 */
export function getLengthLabel(interval: LengthInterval): string {
  switch (interval) {
    case "less_than_60":
      return "Less than 1h";
    case "60_90":
      return "1h - 1h30";
    case "90_120":
      return "1h30 - 2h";
    case "more_than_120":
      return "More than 2h";
  }
}

/**
 * Gets download status label
 */
export function getDownloadStatusLabel(filter: DownloadStatusFilter): string {
  switch (filter) {
    case "all":
      return "All Statuses";
    case "downloaded":
      return "Available";
    case "queued":
      return "Processing";
    case "missing":
      return "Missing";
    case "unreleased":
      return "Unreleased";
    case "none":
      return "Not Downloaded";
  }
}

/**
 * Gets rating filter label
 */
export function getRatingLabel(filter: RatingFilter): string {
  switch (filter) {
    case "all":
      return "All Ratings";
    case "1":
      return "1+";
    case "2":
      return "2+";
    case "3":
      return "3+";
    case "4":
      return "4+";
    case "5":
      return "5+";
    case "6":
      return "6+";
    case "7":
      return "7+";
    case "8":
      return "8+";
    case "9":
      return "9+";
    case "10":
      return "10";
  }
}

/**
 * All decade options for the decade filter, in display order (1900–2020).
 */
export const DECADE_OPTIONS: number[] = [
  1900,
  1910,
  1920,
  1930,
  1940,
  1950,
  1960,
  1970,
  1980,
  1990,
  2000,
  2010,
  2020,
];

/**
 * Gets the display label for a decade (its start year, e.g. "1990s").
 */
export function getDecadeLabel(decade: number): string {
  return `${decade}s`;
}

/**
 * Gets the ten years contained in a decade (e.g. 1990 -> 1990–1999).
 */
export function getDecadeYears(decade: number): number[] {
  return Array.from({ length: 10 }, (_, offset) => decade + offset);
}

/**
 * Parses a decade URL param value; returns null unless it names a known decade.
 */
export function parseDecadeParam(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const decade = Number(value);
  return DECADE_OPTIONS.includes(decade) ? decade : null;
}

/**
 * Parses a year URL param value; returns null unless it falls within the given
 * decade's ten-year span.
 */
export function parseYearParam(
  value: string | null,
  decade: number | null
): number | null {
  if (decade === null || value === null) {
    return null;
  }
  const year = Number(value);
  return Number.isInteger(year) && year >= decade && year <= decade + 9
    ? year
    : null;
}

const WATCHED_DAY_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const WATCHED_MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

/**
 * Parses a `watched` URL param value into an inclusive date range. Accepts
 * "YYYY-MM-DD" (a single day) or "YYYY-MM" (a whole month); returns null for
 * anything else. The range covers local-time day boundaries so that filtering
 * by updatedAt catches every item touched that day/month.
 */
export function parseWatchedParam(
  value: string | null
): WatchedDateFilter | null {
  if (value === null) {
    return null;
  }

  const dayMatch = WATCHED_DAY_PATTERN.exec(value);
  if (dayMatch) {
    const year = Number(dayMatch[1]);
    const month = Number(dayMatch[2]) - 1;
    const day = Number(dayMatch[3]);
    const start = new Date(year, month, day, 0, 0, 0, 0);
    const end = new Date(year, month, day, 23, 59, 59, 999);
    return { start, end };
  }

  const monthMatch = WATCHED_MONTH_PATTERN.exec(value);
  if (monthMatch) {
    const year = Number(monthMatch[1]);
    const month = Number(monthMatch[2]) - 1;
    const start = new Date(year, month, 1, 0, 0, 0, 0);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
    return { start, end };
  }

  return null;
}

/**
 * Formats a watched date range back into its canonical URL param value:
 * "YYYY-MM-DD" when the range is a single day, "YYYY-MM" when it spans a
 * whole month.
 */
export function formatWatchedParam(filter: WatchedDateFilter): string {
  const sameDay =
    filter.start.getFullYear() === filter.end.getFullYear() &&
    filter.start.getMonth() === filter.end.getMonth() &&
    filter.start.getDate() === filter.end.getDate();

  const year = filter.start.getFullYear();
  const month = String(filter.start.getMonth() + 1).padStart(2, "0");
  if (sameDay) {
    const day = String(filter.start.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return `${year}-${month}`;
}

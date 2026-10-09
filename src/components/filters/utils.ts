import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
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
 * Gets the label for a year interval
 */
export function getYearLabel(interval: YearInterval): string {
  switch (interval) {
    case "before_1940":
      return "Before 1940";
    case "1940s":
      return "1940s";
    case "1950s":
      return "1950s";
    case "1960s":
      return "1960s";
    case "1970s":
      return "1970s";
    case "1980s":
      return "1980s";
    case "1990s":
      return "1990s";
    case "2000s":
      return "2000s";
    case "2010s":
      return "2010s";
    case "2020s":
      return "2020s";
    default:
      return "";
  }
}

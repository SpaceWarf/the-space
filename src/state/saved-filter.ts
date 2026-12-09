import type { DbItem } from "./db";
import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
} from "../components/filters/types";
import type { GroupByMode } from "../components/view-controls";

/**
 * Snapshot of the Library view state: every filter-panel value plus the
 * toolbar's sort and grouping controls, captured at save time and restored
 * when the saved filter is applied. Sort and group-by are optional so that
 * presets saved before they were captured still apply (missing fields leave
 * the current toolbar state untouched).
 */
export interface SavedFilterSnapshot {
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
  /** Selected decade start year (optional for backward compatibility) */
  decade?: number | null;
  /** Selected exact release year within the decade (optional for backward compatibility) */
  year?: number | null;
  /** Toolbar sort selection (optional for backward compatibility) */
  sort?: SortOption;
  /** Toolbar grouping mode (optional for backward compatibility) */
  groupBy?: GroupByMode;
}

/**
 * A user-saved library filter preset.
 * Owned by one user; soft-deleted like other collections.
 */
export interface SavedFilter extends DbItem {
  /** User ID who owns this saved filter */
  userId: string;
  /** User-given name for quick selection */
  name: string;
  /** The filter panel state captured at save time */
  filters: SavedFilterSnapshot;
}
import type {
  DiscoverFilters as DiscoverFiltersState,
  DiscoverFiltersUpdate,
} from "../../../state/discover";
import { TV_SORT_OPTIONS } from "../constants";
import { DiscoverFeedTab } from "./DiscoverFeedTab";

/**
 * Props for the TvTab component.
 */
interface TvTabProps {
  /** The current TV filter state */
  filters: DiscoverFiltersState;
  /** Applies the next filter state (value or functional update) on change */
  onFiltersChange: (update: DiscoverFiltersUpdate) => void;
}

/**
 * TV Series discover tab: a reduced filter set (Genre, Year, Rating, Sort) over
 * the TMDB /discover/tv endpoint (no Length/Language/Actor support).
 */
export function TvTab({ filters, onFiltersChange }: TvTabProps) {
  return (
    <DiscoverFeedTab
      mediaType="tv"
      filters={filters}
      onFiltersChange={onFiltersChange}
      sortOptions={TV_SORT_OPTIONS}
      showLength={false}
      showSearch={false}
      showLanguage={false}
    />
  );
}

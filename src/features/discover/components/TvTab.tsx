import type { DiscoverFilters as DiscoverFiltersState } from "../../../state/discover";
import { TV_SORT_OPTIONS } from "../constants";
import { DiscoverFeedTab } from "./DiscoverFeedTab";

/**
 * Props for the TvTab component.
 */
interface TvTabProps {
  /** The current TV filter state */
  filters: DiscoverFiltersState;
  /** Called with the next filter state when a control changes */
  onFiltersChange: (filters: DiscoverFiltersState) => void;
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
      noun="TV series"
    />
  );
}

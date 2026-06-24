import type { DiscoverFilters as DiscoverFiltersState } from "../../../state/discover";
import { MOVIE_SORT_OPTIONS } from "../constants";
import { DiscoverFeedTab } from "./DiscoverFeedTab";

/**
 * Props for the MoviesTab component.
 */
interface MoviesTabProps {
  /** The current movie filter state */
  filters: DiscoverFiltersState;
  /** Called with the next filter state when a control changes */
  onFiltersChange: (filters: DiscoverFiltersState) => void;
}

/**
 * Movies discover tab: the full filter set (including Actor) over the TMDB
 * /discover/movie endpoint.
 */
export function MoviesTab({ filters, onFiltersChange }: MoviesTabProps) {
  return (
    <DiscoverFeedTab
      mediaType="movie"
      filters={filters}
      onFiltersChange={onFiltersChange}
      sortOptions={MOVIE_SORT_OPTIONS}
      showLength={true}
      showSearch={true}
      showLanguage={true}
      noun="movies"
    />
  );
}

import { useContext, useMemo } from "react";
import { EmptyState } from "../../../components/empty-state";
import { SortMenu } from "../../../components/sort-menu";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import { usePersistedState } from "../../../hooks";
import type { DiscoverFilters as DiscoverFiltersState } from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import { useAddToLibrary } from "../hooks/useAddToLibrary";
import { useGenres } from "../hooks/useMovieGenres";
import { useLibraryTmdbIds } from "../hooks/useLibraryTmdbIds";
import { useJellyfinRecentlyAdded } from "../hooks/useJellyfinRecentlyAdded";
import { useRecentlyAdded } from "../hooks/useRecentlyAdded";
import { matchesDiscoverFilters } from "../utils/clientFilter";
import {
  buildClientSortOptions,
  sortDiscoverResults,
  type ClientSortKey,
} from "../utils/clientSort";
import { DiscoverFilters } from "./DiscoverFilters";
import { DiscoverResults } from "./DiscoverResults";

/**
 * Sort options for the Recently Added tab (default preserves recency order).
 */
const SORT_OPTIONS = buildClientSortOptions("Recently added");

/**
 * Maximum number of recently-added Jellyfin movies to show.
 */
const RECENTLY_ADDED_LIMIT = 50;

/**
 * Props for the RecentlyAddedTab component.
 */
interface RecentlyAddedTabProps {
  /** The current recently-added filter state */
  filters: DiscoverFiltersState;
  /** Called with the next filter state when a control changes */
  onFiltersChange: (filters: DiscoverFiltersState) => void;
}

/**
 * Recently Added tab: date-ordered Jellyfin movies enriched with TMDB data. The enriched
 * results are filtered client-side (the list is already fully loaded, so no
 * re-fetch is needed) using the shared Discover filter controls.
 */
export function RecentlyAddedTab({
  filters,
  onFiltersChange,
}: RecentlyAddedTabProps) {
  const { userData } = useContext(DataContext);
  const [sort, setSort] = usePersistedState<ClientSortKey>(
    "space.discover.recentlyAdded.sort",
    "default"
  );

  const {
    movies: recentlyAdded,
    loading: jellyfinLoading,
    error: jellyfinError,
  } = useJellyfinRecentlyAdded(RECENTLY_ADDED_LIMIT, true);

  const {
    results,
    loading: tmdbLoading,
    error: tmdbError,
  } = useRecentlyAdded(recentlyAdded, true);
  const { genres, genresById, loading: genresLoading } = useGenres("movie");
  const libraryTmdbIds = useLibraryTmdbIds();
  const addToLibrary = useAddToLibrary();

  // Apply the Discover filters to the already-loaded results client-side, then
  // apply the chosen client-side sort ("default" preserves recently-added order).
  const filteredResults = useMemo<TmdbDiscoverMovieResult[]>(() => {
    const filtered = results.filter((result) =>
      matchesDiscoverFilters(result, filters)
    );
    return sortDiscoverResults(filtered, sort);
  }, [results, filters, sort]);

  // Surface either stage's failure, and stay in the loading state until both
  // the Jellyfin fetch and the TMDB enrichment have settled.
  const error = jellyfinError ?? tmdbError;
  const loading = jellyfinLoading || tmdbLoading;

  return (
    <>
      <DiscoverFilters
        filters={filters}
        onChange={onFiltersChange}
        genres={genres}
        genresLoading={genresLoading}
        showSearch={false}
      />

      <div className="discover__notice">
        <i className="fas fa-circle-info" aria-hidden="true" />
        <span>
          Showing the {RECENTLY_ADDED_LIMIT} most recently added movies on your
          Jellyfin server.
        </span>
      </div>

      {!loading && !error && filteredResults.length > 0 && (
        <div className="discover__toolbar">
          <SortMenu options={SORT_OPTIONS} value={sort} onChange={setSort} />
        </div>
      )}

      <div className="discover__results">
        {loading ? (
          <Spinner size="large" text="Loading recent additions..." centered />
        ) : error ? (
          <EmptyState
            icon="fa-triangle-exclamation"
            title="Couldn't load results"
            description={error}
          />
        ) : results.length === 0 ? (
          <EmptyState
            icon="fa-film"
            title="Nothing recently added"
            description="No movies have been added to your Jellyfin server recently."
          />
        ) : filteredResults.length === 0 ? (
          <EmptyState
            icon="fa-filter"
            title="No results match these filters"
            description="Try adjusting or resetting the filters to see more of your recent additions."
          />
        ) : (
          <DiscoverResults
            key={sort}
            results={filteredResults}
            genresById={genresById}
            userId={userData?.id ?? ""}
            onAddToLibrary={addToLibrary}
            libraryTmdbIds={libraryTmdbIds}
          />
        )}
      </div>
    </>
  );
}

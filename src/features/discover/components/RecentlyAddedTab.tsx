import { useContext, useMemo } from "react";
import { EmptyState } from "../../../components/empty-state";
import { Skeleton } from "../../../components/skeleton";
import { SortMenu } from "../../../components/sort-menu";
import { DataContext } from "../../../contexts/DataContext";
import { usePersistedState } from "../../../hooks";
import type {
  DiscoverFilters as DiscoverFiltersState,
  DiscoverFiltersUpdate,
} from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import { useAddToLibrary } from "../hooks/useAddToLibrary";
import { useGenres } from "../hooks/useMovieGenres";
import { useLibraryTmdbIds } from "../hooks/useLibraryTmdbIds";
import { getRecentlyAddedMedia } from "../../../utils/seerrPlayback";
import { useRecentlyAdded } from "../hooks/useRecentlyAdded";
import { matchesDiscoverFilters } from "../utils/clientFilter";
import { DISCOVER_PERSISTENCE_KEYS } from "../constants";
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
 * Maximum number of recently-added movies to show.
 */
const RECENTLY_ADDED_LIMIT = 50;

/**
 * Props for the RecentlyAddedTab component.
 */
interface RecentlyAddedTabProps {
  /** The current recently-added filter state */
  filters: DiscoverFiltersState;
  /** Applies the next filter state (value or functional update) on change */
  onFiltersChange: (update: DiscoverFiltersUpdate) => void;
}

/**
 * Recently Added tab: date-ordered Seerr movies and TV shows enriched with TMDB
 * data. The enriched results are filtered client-side (the list is already
 * fully loaded, so no re-fetch is needed) using the shared Discover filter
 * controls.
 *
 * TV series appear as show-level entries: the Seerr catalog tracks a show once
 * (with its seasons collapsed in `seasons`), never per episode, so this list is
 * movie/TV granular by construction — seasons, not episodes.
 */
export function RecentlyAddedTab({
  filters,
  onFiltersChange,
}: RecentlyAddedTabProps) {
  const { userData, seerrMedia, seerrLoaded, seerrError } = useContext(DataContext);
  const [sort, setSort] = usePersistedState<ClientSortKey>(
    DISCOVER_PERSISTENCE_KEYS.recentlyAddedSort,
    "default"
  );

  const recentlyAdded = useMemo(() => seerrError ? [] : getRecentlyAddedMedia(seerrMedia, RECENTLY_ADDED_LIMIT), [seerrMedia, seerrError]);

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
  // the Seerr catalog and TMDB enrichment have settled.
  const error = seerrError ?? tmdbError;
  const loading = !seerrLoaded || tmdbLoading;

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
          Showing the {RECENTLY_ADDED_LIMIT} most recently added movies and TV
          shows on your Jellyfin server, based on Seerr’s latest scan.
        </span>
      </div>

      {!loading && !error && filteredResults.length > 0 && (
        <div className="discover__toolbar">
          {/* Post-filter count against the loaded total: "24 of 50 titles" when
              filters hide some entries, "50 titles" when they hide none. A live
              region so screen readers announce filter changes. */}
          <span className="discover__count" role="status">
            {filteredResults.length < results.length
              ? `${filteredResults.length.toLocaleString()} of ${results.length.toLocaleString()} titles`
              : `${results.length.toLocaleString()} titles`}
          </span>
          <SortMenu options={SORT_OPTIONS} value={sort} onChange={setSort} />
        </div>
      )}

      <div className="discover__results">
        {loading ? (
          <div className="discover__skeleton-grid">
            {[...Array(10)].map((_, i) => (
              <Skeleton key={i} height="280px" />
            ))}
          </div>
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
            description="No movies or TV shows have been added to your Jellyfin server recently."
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

import { useContext, useMemo } from "react";
import { EmptyState } from "../../../components/empty-state";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import { PlexService } from "../../../services/plex";
import type { DiscoverFilters as DiscoverFiltersState } from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import { useAddToLibrary } from "../hooks/useAddToLibrary";
import { useGenres } from "../hooks/useMovieGenres";
import { useLibraryTmdbIds } from "../hooks/useLibraryTmdbIds";
import { usePlexRecentlyAdded } from "../hooks/usePlexRecentlyAdded";
import { useRecentlyAdded } from "../hooks/useRecentlyAdded";
import { matchesDiscoverFilters } from "../utils/clientFilter";
import { DiscoverFilters } from "./DiscoverFilters";
import { DiscoverResults } from "./DiscoverResults";

/**
 * Maximum number of recently-added Plex movies to show.
 */
const RECENTLY_ADDED_LIMIT = 40;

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
 * Recently Added tab: the most recently-added Plex movies, fetched from Plex's
 * dedicated recently-added endpoint and enriched with TMDB data. The enriched
 * results are filtered client-side (the list is already fully loaded, so no
 * re-fetch is needed) using the shared Discover filter controls.
 */
export function RecentlyAddedTab({
  filters,
  onFiltersChange,
}: RecentlyAddedTabProps) {
  const { userData } = useContext(DataContext);

  // Scope to the configured movies library when set; otherwise fall back to the
  // server-wide recently-added endpoint across all movie libraries.
  const moviesSectionId = PlexService.getMoviesSectionId();

  const {
    movies: recentlyAdded,
    loading: plexLoading,
    error: plexError,
  } = usePlexRecentlyAdded(RECENTLY_ADDED_LIMIT, true, moviesSectionId);

  const {
    results,
    loading: tmdbLoading,
    error: tmdbError,
  } = useRecentlyAdded(recentlyAdded, true);
  const { genres, genresById, loading: genresLoading } = useGenres("movie");
  const libraryTmdbIds = useLibraryTmdbIds();
  const addToLibrary = useAddToLibrary();

  // Apply the Discover filters to the already-loaded results client-side. The
  // recently-added order (newest first) is preserved, so sort is not applied.
  const filteredResults = useMemo<TmdbDiscoverMovieResult[]>(() => {
    return results.filter((result) => matchesDiscoverFilters(result, filters));
  }, [results, filters]);

  // Surface either stage's failure, and stay in the loading state until both
  // the Plex fetch and the TMDB enrichment have settled.
  const error = plexError ?? tmdbError;
  const loading = plexLoading || tmdbLoading;

  return (
    <>
      <DiscoverFilters
        filters={filters}
        onChange={onFiltersChange}
        genres={genres}
        genresLoading={genresLoading}
        showSort={false}
        showSearch={false}
      />

      <div className="discover__notice">
        <i className="fas fa-circle-info" aria-hidden="true" />
        <span>
          Showing the {RECENTLY_ADDED_LIMIT} most recently added movies on your
          Plex server.
        </span>
      </div>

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
            description="No movies have been added to your Plex server recently."
          />
        ) : filteredResults.length === 0 ? (
          <EmptyState
            icon="fa-filter"
            title="No results match these filters"
            description="Try adjusting or resetting the filters to see more of your recent additions."
          />
        ) : (
          <DiscoverResults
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

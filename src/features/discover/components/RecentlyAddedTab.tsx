import { useContext, useMemo } from "react";
import { EmptyState } from "../../../components/empty-state";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import type { PlexLibraryItem } from "../../../state/plex";
import { useAddToLibrary } from "../hooks/useAddToLibrary";
import { useGenres } from "../hooks/useMovieGenres";
import { useLibraryTmdbIds } from "../hooks/useLibraryTmdbIds";
import { useRecentlyAdded } from "../hooks/useRecentlyAdded";
import { DiscoverResults } from "./DiscoverResults";

/**
 * Maximum number of recently-added Plex movies to show.
 */
const RECENTLY_ADDED_LIMIT = 40;

/**
 * Recently Added tab: the most recently-added Plex movies, enriched with TMDB
 * data and shown as standard posters.
 */
export function RecentlyAddedTab() {
  const { userData, plexLibraryItems } = useContext(DataContext);

  const recentlyAdded = useMemo<PlexLibraryItem[]>(() => {
    return plexLibraryItems
      .filter((item) => item.type === "movie")
      .slice()
      .sort((a, b) => b.addedAt - a.addedAt)
      .slice(0, RECENTLY_ADDED_LIMIT);
  }, [plexLibraryItems]);

  const { results, loading, error } = useRecentlyAdded(recentlyAdded, true);
  const { genresById } = useGenres("movie");
  const libraryTmdbIds = useLibraryTmdbIds();
  const addToLibrary = useAddToLibrary();

  return (
    <>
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
        ) : (
          <DiscoverResults
            results={results}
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

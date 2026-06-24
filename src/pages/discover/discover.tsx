import { useContext, useMemo, useState } from "react";
import { Link } from "react-router";
import { EmptyState } from "../../components/empty-state";
import { Spinner } from "../../components/spinner/spinner";
import { ROUTES } from "../../constants";
import { DataContext } from "../../contexts/DataContext";
import {
  DEFAULT_DISCOVER_FILTERS,
  DiscoverFilters,
  DiscoverResults,
  matchesDiscoverFilters,
  useDiscover,
  useInfiniteScroll,
  useLetterboxdRecommendations,
  useMovieGenres,
  useRecentlyAdded,
} from "../../features/discover";
import type { RecommendationInfo } from "../../features/discover/components/DiscoverResults";
import { FirestoreService } from "../../services/firestore";
import { TmdbService } from "../../services/tmdb";
import type { DiscoverFilters as DiscoverFiltersState } from "../../state/discover";
import type { Item } from "../../state/item";
import type { PlexLibraryItem } from "../../state/plex";
import type { TmdbDiscoverMovieResult } from "../../state/tmdb";
import { PageWrapper } from "../page-wrapper";
import "./discover.scss";

/**
 * The Discover views the user can switch between.
 */
type DiscoverView = "discover" | "recommendations" | "recently-added";

/**
 * Maximum number of recently-added Plex movies to show.
 */
const RECENTLY_ADDED_LIMIT = 40;

/**
 * Discover page component.
 *
 * Lets the user browse movies via TMDB filters, with paginated results and the
 * ability to add a movie to their library. A "Letterboxd Recommendations"
 * toggle swaps the feed for movies recommended (via TMDB) by the films the user
 * rated highly on their Letterboxd RSS feed, using the same filters minus sort.
 * Films already in the library are excluded from both views.
 */
export function Discover() {
  const { userData, items, plexLibraryItems, refreshItems } =
    useContext(DataContext);
  const [filters, setFilters] = useState<DiscoverFiltersState>(
    DEFAULT_DISCOVER_FILTERS
  );
  const [view, setView] = useState<DiscoverView>("discover");

  const username = userData?.letterboxdUsername ?? null;
  const hasUsername = Boolean(username && username.trim());
  const inRecommendationsMode = view === "recommendations" && hasUsername;
  const inRecentlyAddedMode = view === "recently-added";

  /**
   * Toggles a view on/off, returning to the default discover feed when the same
   * view is toggled again.
   * @param target - The view to toggle
   */
  const toggleView = (target: DiscoverView): void => {
    setView((previous) => (previous === target ? "discover" : target));
  };

  const { genres, genresById, loading: genresLoading } = useMovieGenres();
  const {
    results: discoverResults,
    loading: discoverLoading,
    loadingMore,
    error: discoverError,
    hasMore,
    loadMore,
  } = useDiscover(filters);
  const {
    recommendations,
    loading: recommendationsLoading,
    error: recommendationsError,
  } = useLetterboxdRecommendations(username, inRecommendationsMode);

  /**
   * TMDB ids already present in the user's library (excluded from both views).
   */
  const libraryTmdbIds = useMemo<Set<number>>(() => {
    return new Set(items.map((item) => item.tmdbId));
  }, [items]);

  /**
   * The most recently-added Plex movies, newest first. The TMDB id is resolved
   * later (by id, guid, IMDb id, or title+year) so items without a tmdbId are
   * still included.
   */
  const recentlyAdded = useMemo<PlexLibraryItem[]>(() => {
    return plexLibraryItems
      .filter((item) => item.type === "movie")
      .slice()
      .sort((a, b) => b.addedAt - a.addedAt)
      .slice(0, RECENTLY_ADDED_LIMIT);
  }, [plexLibraryItems]);

  const {
    results: recentlyAddedResults,
    loading: recentlyAddedLoading,
    error: recentlyAddedError,
  } = useRecentlyAdded(recentlyAdded, inRecentlyAddedMode);

  /**
   * The results to display. In recommendations mode, the Letterboxd-derived
   * recommendations are filtered client-side by the active filters (sort is not
   * applied). Otherwise, the TMDB discover feed is shown. Library items are
   * always excluded.
   */
  const results = useMemo<TmdbDiscoverMovieResult[]>(() => {
    if (inRecentlyAddedMode) {
      return recentlyAddedResults;
    }
    if (inRecommendationsMode) {
      return recommendations
        .filter(
          (recommendation) =>
            !libraryTmdbIds.has(recommendation.movie.id) &&
            matchesDiscoverFilters(recommendation.movie, filters)
        )
        .map((recommendation) => recommendation.movie);
    }
    return discoverResults.filter(
      (result) => !libraryTmdbIds.has(result.id)
    );
  }, [
    inRecentlyAddedMode,
    recentlyAddedResults,
    inRecommendationsMode,
    recommendations,
    discoverResults,
    filters,
    libraryTmdbIds,
  ]);

  /**
   * Heart-badge attribution keyed by TMDB id (recommendations mode only).
   */
  const recommendationInfo = useMemo<
    ReadonlyMap<number, RecommendationInfo>
  >(() => {
    const map = new Map<number, RecommendationInfo>();
    if (inRecommendationsMode) {
      recommendations.forEach((recommendation) => {
        map.set(recommendation.movie.id, {
          count: recommendation.recommendedByCount,
          seeds: recommendation.recommendedBy,
        });
      });
    }
    return map;
  }, [inRecommendationsMode, recommendations]);

  const isLoading = inRecentlyAddedMode
    ? recentlyAddedLoading
    : inRecommendationsMode
    ? recommendationsLoading
    : discoverLoading;
  const error = inRecentlyAddedMode
    ? recentlyAddedError
    : inRecommendationsMode
    ? recommendationsError
    : discoverError;

  /**
   * Sentinel for infinite scroll (discover feed only): loads the next page when
   * scrolled near the bottom while more results remain.
   */
  const setSentinelRef = useInfiniteScroll(
    loadMore,
    view === "discover" &&
      hasMore &&
      !discoverLoading &&
      !loadingMore &&
      !discoverError
  );

  /**
   * Adds a discovered movie to the user's library by enriching it from TMDB.
   * @param tmdbId - The movie's TMDB id
   * @param mediaType - The media type (always "movie" for Discover)
   */
  const handleAddToLibrary = async (
    tmdbId: number,
    mediaType: "movie" | "tv"
  ): Promise<void> => {
    if (!userData) {
      throw new Error("User not authenticated");
    }
    const enrichedItem = await TmdbService.enrichItemFromId(tmdbId, mediaType);
    const itemData: Omit<
      Item,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    > = {
      ...enrichedItem,
      status: "to_watch",
    };
    await FirestoreService.createItem(userData.id, itemData);
    await refreshItems();
  };

  /**
   * Renders the results region based on loading/error/empty/data state.
   * @returns The results content
   */
  const renderResults = (): React.ReactNode => {
    if (isLoading) {
      return (
        <Spinner
          size="large"
          text={
            inRecentlyAddedMode
              ? "Loading recent additions..."
              : inRecommendationsMode
              ? "Building your recommendations..."
              : "Finding movies..."
          }
          centered
        />
      );
    }

    if (error) {
      return (
        <EmptyState
          icon="fa-triangle-exclamation"
          title="Couldn't load movies"
          description={error}
        />
      );
    }

    if (results.length === 0) {
      return (
        <EmptyState
          icon="fa-film"
          title="No movies found"
          description={
            inRecentlyAddedMode
              ? "No movies have been added to your Plex server recently."
              : inRecommendationsMode
              ? "No recommendations match these filters. Try widening them, or rate more films highly on Letterboxd."
              : "Try adjusting your filters to widen the search."
          }
        />
      );
    }

    return (
      <DiscoverResults
        results={results}
        genresById={genresById}
        userId={userData?.id ?? ""}
        onAddToLibrary={handleAddToLibrary}
        recommendationInfo={
          inRecommendationsMode ? recommendationInfo : undefined
        }
        libraryTmdbIds={libraryTmdbIds}
      />
    );
  };

  return (
    <PageWrapper>
      <div className="discover">
        <div className="discover-header">
          <div className="discover-header__heading">
            <h1 className="discover-header__title">
              Discover
              <span className="discover-header__beta">Beta</span>
            </h1>
            <p className="discover-header__subtitle">
              {inRecommendationsMode
                ? "Recommended from your Letterboxd ratings"
                : inRecentlyAddedMode
                ? "Recently added to your Plex server"
                : "Find movies to watch"}
            </p>
          </div>
          <div className="discover-header__actions">
            <button
              type="button"
              className={`discover__view-toggle ${
                inRecentlyAddedMode ? "btn-primary" : "btn-secondary"
              }`}
              onClick={() => toggleView("recently-added")}
              aria-pressed={inRecentlyAddedMode}
            >
              <i className="fas fa-clock-rotate-left" aria-hidden="true" />
              <span>Recently Added</span>
            </button>
            {hasUsername ? (
              <button
                type="button"
                className={`discover__view-toggle ${
                  inRecommendationsMode ? "btn-primary" : "btn-secondary"
                }`}
                onClick={() => toggleView("recommendations")}
                aria-pressed={inRecommendationsMode}
              >
                <span className="discover__letterboxd-logo" aria-hidden="true">
                  <span className="discover__letterboxd-dot discover__letterboxd-dot--orange" />
                  <span className="discover__letterboxd-dot discover__letterboxd-dot--green" />
                  <span className="discover__letterboxd-dot discover__letterboxd-dot--blue" />
                </span>
                <span>Letterboxd Recommendations</span>
              </button>
            ) : (
              <Link
                to={`${ROUTES.PROFILE}?tab=integrations`}
                className="discover__rec-prompt"
              >
                <span className="discover__letterboxd-logo" aria-hidden="true">
                  <span className="discover__letterboxd-dot discover__letterboxd-dot--orange" />
                  <span className="discover__letterboxd-dot discover__letterboxd-dot--green" />
                  <span className="discover__letterboxd-dot discover__letterboxd-dot--blue" />
                </span>
                <span>Connect Letterboxd for recommendations</span>
              </Link>
            )}
          </div>
        </div>

        {!inRecentlyAddedMode && (
          <DiscoverFilters
            filters={filters}
            onChange={setFilters}
            genres={genres}
            genresLoading={genresLoading}
            showSort={!inRecommendationsMode}
            showLength={!inRecommendationsMode}
            showSearch={!inRecommendationsMode}
          />
        )}

        {inRecommendationsMode && (
          <div className="discover__notice">
            <i className="fas fa-circle-info" aria-hidden="true" />
            <span>
              Recommendations are based on the last 50 movies you rated on
              Letterboxd.
            </span>
          </div>
        )}

        {inRecentlyAddedMode && (
          <div className="discover__notice">
            <i className="fas fa-circle-info" aria-hidden="true" />
            <span>
              Showing the {RECENTLY_ADDED_LIMIT} most recently added movies on
              your Plex server.
            </span>
          </div>
        )}

        <div className="discover__results">
          {renderResults()}
          {view === "discover" &&
            !discoverLoading &&
            !discoverError &&
            results.length > 0 && (
              <>
                {hasMore && (
                  <div
                    ref={setSentinelRef}
                    className="discover__sentinel"
                    aria-hidden="true"
                  />
                )}
                {loadingMore && (
                  <div className="discover__loading-more">
                    <Spinner size="small" variant="dots" />
                  </div>
                )}
              </>
            )}
        </div>
      </div>
    </PageWrapper>
  );
}

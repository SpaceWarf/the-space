import { useContext, useMemo, useState } from "react";
import { Button } from "../../components/button";
import { EmptyState } from "../../components/empty-state";
import { Spinner } from "../../components/spinner/spinner";
import { DataContext } from "../../contexts/DataContext";
import {
  DEFAULT_DISCOVER_FILTERS,
  DiscoverFilters,
  DiscoverResults,
  PersonalizeToggle,
  useDiscover,
  useLetterboxdProfile,
  useMovieGenres,
} from "../../features/discover";
import { scoreDiscoverResults } from "../../features/discover/utils/tasteProfile";
import { FirestoreService } from "../../services/firestore";
import { TmdbService } from "../../services/tmdb";
import type { DiscoverFilters as DiscoverFiltersState } from "../../state/discover";
import type { Item } from "../../state/item";
import { PageWrapper } from "../page-wrapper";
import "./discover.scss";

/**
 * Tooltip text explaining the scoring numbers shown on Discover cards.
 */
const SCORE_INFO_TEXT: string = [
  "match: how closely a film fits your Letterboxd taste (recommendations + favorite genres), 0-100 relative to these results.",
  "base: the film's popularity rank within these results (TMDB order), 0-100.",
  "weight: the overall score the list is sorted by, combining match (primary) and base (tiebreaker).",
].join("\n");

/**
 * Discover page component.
 *
 * Lets any user browse movies via TMDB filters, and—when a Letterboxd username
 * is connected—optionally re-ranks results using the member's taste profile
 * (RSS ratings plus the TMDB recommendations graph), hiding films they have
 * already watched or that are already in their library.
 */
export function Discover() {
  const { userData, items, refreshItems } = useContext(DataContext);
  const [filters, setFilters] = useState<DiscoverFiltersState>(
    DEFAULT_DISCOVER_FILTERS
  );
  const [personalizeOn, setPersonalizeOn] = useState<boolean>(true);
  const [showScoreDetails, setShowScoreDetails] = useState<boolean>(false);

  const username = userData?.letterboxdUsername ?? null;
  const hasUsername = Boolean(username && username.trim());

  const { genres, genresById, loading: genresLoading } = useMovieGenres();
  const {
    batches,
    loading: discoverLoading,
    loadingMore,
    error: discoverError,
    hasMore,
    loadMore,
  } = useDiscover(filters);
  const { profile, loading: profileLoading } = useLetterboxdProfile(
    username,
    personalizeOn && hasUsername
  );

  const personalized = personalizeOn && hasUsername && profile !== null;

  /**
   * TMDB ids already present in the user's library (always excluded).
   */
  const libraryTmdbIds = useMemo<Set<number>>(() => {
    return new Set(items.map((item) => item.tmdbId));
  }, [items]);

  /**
   * Combined exclusion set: library items plus (when personalizing) every film
   * already rated on Letterboxd.
   */
  const excludedTmdbIds = useMemo<Set<number>>(() => {
    const excluded = new Set<number>(libraryTmdbIds);
    if (personalized && profile) {
      profile.ratedTmdbIds.forEach((tmdbId) => excluded.add(tmdbId));
    }
    return excluded;
  }, [libraryTmdbIds, personalized, profile]);

  /**
   * Final scored + ordered results for display. Each load batch is scored and
   * sorted independently, then concatenated, so loading more never reorders the
   * results already on screen.
   */
  const scoredResults = useMemo(() => {
    return batches.flatMap((batch) =>
      scoreDiscoverResults({
        results: batch,
        profile,
        excludedTmdbIds,
        personalize: personalized,
      })
    );
  }, [batches, profile, excludedTmdbIds, personalized]);

  /**
   * Number of fetched results hidden by the exclusion set.
   */
  const hiddenCount = useMemo<number>(() => {
    return batches
      .flat()
      .filter((result) => excludedTmdbIds.has(result.id)).length;
  }, [batches, excludedTmdbIds]);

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
    if (discoverLoading) {
      return <Spinner size="large" text="Finding movies..." centered />;
    }

    if (discoverError) {
      return (
        <EmptyState
          icon="fa-triangle-exclamation"
          title="Couldn't load movies"
          description={discoverError}
        />
      );
    }

    if (scoredResults.length === 0) {
      return (
        <EmptyState
          icon="fa-film"
          title="No movies found"
          description="Try adjusting your filters to widen the search."
        />
      );
    }

    return (
      <DiscoverResults
        results={scoredResults}
        genresById={genresById}
        userId={userData?.id ?? ""}
        personalized={personalized}
        showScoreDetails={showScoreDetails}
        onAddToLibrary={handleAddToLibrary}
      />
    );
  };

  return (
    <PageWrapper>
      <div className="discover">
        <div className="discover-header">
          <div className="discover-header__heading">
            <h1 className="discover-header__title">Discover</h1>
            <p className="discover-header__subtitle">
              {personalized
                ? "Personalized from your Letterboxd taste"
                : "Find movies to watch"}
            </p>
          </div>
          <PersonalizeToggle
            hasUsername={hasUsername}
            value={personalizeOn}
            onChange={setPersonalizeOn}
            loading={profileLoading}
          />
        </div>

        <DiscoverFilters
          filters={filters}
          onChange={setFilters}
          genres={genres}
          genresLoading={genresLoading}
        />

        {personalized && profile && (
          <div className="discover__meta">
            <div className="discover__summary">
              <i className="fas fa-circle-info" aria-hidden="true" />
              <span>
                Weighted by your latest {profile.ratedCount} rated films
                {hiddenCount > 0
                  ? ` - ${hiddenCount} already-watched hidden`
                  : ""}
              </span>
            </div>
            <div className="discover__detail-controls">
              <label className="discover__detail-toggle">
                <input
                  type="checkbox"
                  checked={showScoreDetails}
                  onChange={(event) =>
                    setShowScoreDetails(event.target.checked)
                  }
                />
                <span>Show base &amp; weight</span>
              </label>
              <span
                className="discover__detail-info"
                tabIndex={0}
                role="img"
                aria-label={SCORE_INFO_TEXT}
                title={SCORE_INFO_TEXT}
              >
                <i className="fas fa-circle-info" aria-hidden="true" />
              </span>
            </div>
          </div>
        )}

        <div className="discover__results">
          {renderResults()}
          {!discoverLoading &&
            !discoverError &&
            scoredResults.length > 0 &&
            hasMore && (
              <div className="discover__load-more">
                <Button
                  variant="secondary"
                  onClick={loadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? "Loading..." : "Load more"}
                </Button>
              </div>
            )}
        </div>
      </div>
    </PageWrapper>
  );
}

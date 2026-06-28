import { useContext, useMemo } from "react";
import { Link } from "react-router";
import { EmptyState } from "../../../components/empty-state";
import { Spinner } from "../../../components/spinner/spinner";
import { ROUTES } from "../../../constants";
import { DataContext } from "../../../contexts/DataContext";
import { LetterboxdService } from "../../../services/letterboxd";
import type { DiscoverFilters as DiscoverFiltersState } from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import { useAddToLibrary } from "../hooks/useAddToLibrary";
import { useLetterboxdRecommendations } from "../hooks/useLetterboxdRecommendations";
import { useLibraryTmdbIds } from "../hooks/useLibraryTmdbIds";
import { useGenres } from "../hooks/useMovieGenres";
import { matchesDiscoverFilters } from "../utils/clientFilter";
import { DiscoverFilters } from "./DiscoverFilters";
import { DiscoverResults, type RecommendationInfo } from "./DiscoverResults";

/**
 * Props for the RecommendationsTab component.
 */
interface RecommendationsTabProps {
  /** The current recommendation filter state */
  filters: DiscoverFiltersState;
  /** Called with the next filter state when a control changes */
  onFiltersChange: (filters: DiscoverFiltersState) => void;
}

/**
 * Letterboxd Recommendations tab: movies recommended (via TMDB) by the user's
 * highly-rated Letterboxd films, filtered client-side and attributed with heart
 * badges. Only rendered when a Letterboxd username is connected.
 */
export function RecommendationsTab({
  filters,
  onFiltersChange,
}: RecommendationsTabProps) {
  const { userData } = useContext(DataContext);
  const username = userData?.letterboxdUsername ?? null;
  const positiveRatingThreshold =
    LetterboxdService.normalizePositiveRatingThreshold(
      userData?.letterboxdPositiveRatingThreshold,
    );

  const { recommendations, loading, error } = useLetterboxdRecommendations(
    username,
    positiveRatingThreshold,
    true,
  );
  const { genres, genresById, loading: genresLoading } = useGenres("movie");
  const libraryTmdbIds = useLibraryTmdbIds();
  const addToLibrary = useAddToLibrary();

  const results = useMemo<TmdbDiscoverMovieResult[]>(() => {
    return recommendations
      .filter(
        (recommendation) =>
          !libraryTmdbIds.has(recommendation.movie.id) &&
          matchesDiscoverFilters(recommendation.movie, filters),
      )
      .map((recommendation) => recommendation.movie);
  }, [recommendations, libraryTmdbIds, filters]);

  const recommendationInfo = useMemo<
    ReadonlyMap<number, RecommendationInfo>
  >(() => {
    const map = new Map<number, RecommendationInfo>();
    recommendations.forEach((recommendation) => {
      map.set(recommendation.movie.id, {
        count: recommendation.recommendedByCount,
        seeds: recommendation.recommendedBy,
      });
    });
    return map;
  }, [recommendations]);

  return (
    <>
      <DiscoverFilters
        filters={filters}
        onChange={onFiltersChange}
        genres={genres}
        genresLoading={genresLoading}
        showSort={false}
        showLength={false}
        showSearch={false}
      />

      <div className="discover__notice">
        <i className="fas fa-circle-info" aria-hidden="true" />
        <span className="discover__notice-text">
          Built from your latest 50 Letterboxd ratings: films you rated{" "}
          {positiveRatingThreshold.toFixed(1)}★ or higher are used as seeds for
          the recommendations.
        </span>
        <Link
          className="discover__notice-link"
          to={`${ROUTES.PROFILE}?tab=integrations`}
        >
          <i className="fas fa-sliders" aria-hidden="true" />
          <span>Configure</span>
        </Link>
      </div>

      <div className="discover__results">
        {loading ? (
          <Spinner
            size="large"
            text="Building your recommendations..."
            centered
          />
        ) : error ? (
          <EmptyState
            icon="fa-triangle-exclamation"
            title="Couldn't load recommendations"
            description={error}
          />
        ) : results.length === 0 ? (
          <EmptyState
            icon="fa-film"
            title="No recommendations found"
            description="No recommendations match these filters. Try widening them, or rate more films highly on Letterboxd."
          />
        ) : (
          <DiscoverResults
            results={results}
            genresById={genresById}
            userId={userData?.id ?? ""}
            onAddToLibrary={addToLibrary}
            recommendationInfo={recommendationInfo}
            libraryTmdbIds={libraryTmdbIds}
          />
        )}
      </div>
    </>
  );
}

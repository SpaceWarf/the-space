import { useContext, useMemo } from "react";
import { EmptyState } from "../../../components/empty-state";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import type { DiscoverFilters as DiscoverFiltersState } from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import { useAddToLibrary } from "../hooks/useAddToLibrary";
import { useGenres } from "../hooks/useMovieGenres";
import { useLetterboxdRecommendations } from "../hooks/useLetterboxdRecommendations";
import { useLibraryTmdbIds } from "../hooks/useLibraryTmdbIds";
import { matchesDiscoverFilters } from "../utils/clientFilter";
import { DiscoverFilters } from "./DiscoverFilters";
import {
  DiscoverResults,
  type RecommendationInfo,
} from "./DiscoverResults";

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

  const { recommendations, loading, error } = useLetterboxdRecommendations(
    username,
    true
  );
  const { genres, genresById, loading: genresLoading } = useGenres("movie");
  const libraryTmdbIds = useLibraryTmdbIds();
  const addToLibrary = useAddToLibrary();

  const results = useMemo<TmdbDiscoverMovieResult[]>(() => {
    return recommendations
      .filter(
        (recommendation) =>
          !libraryTmdbIds.has(recommendation.movie.id) &&
          matchesDiscoverFilters(recommendation.movie, filters)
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
        <span>
          Recommendations are based on the last 50 movies you rated on
          Letterboxd.
        </span>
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

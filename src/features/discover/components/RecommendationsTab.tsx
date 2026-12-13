import { useContext, useMemo } from "react";
import { Link } from "react-router";
import { EmptyState } from "../../../components/empty-state";
import { Skeleton } from "../../../components/skeleton";
import { SortMenu, type SortOption } from "../../../components/sort-menu";
import { ROUTES } from "../../../constants";
import { DataContext } from "../../../contexts/DataContext";
import { usePersistedState } from "../../../hooks";
import { LetterboxdService } from "../../../services/letterboxd";
import type {
  DiscoverFilters as DiscoverFiltersState,
  DiscoverFiltersUpdate,
} from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import { useAddToLibrary } from "../hooks/useAddToLibrary";
import { useLetterboxdRecommendations, type DiscoverRecAlgorithm } from "../hooks/useLetterboxdRecommendations";
import { useLibraryTmdbIds } from "../hooks/useLibraryTmdbIds";
import { useGenres } from "../hooks/useMovieGenres";
import { matchesDiscoverFilters } from "../utils/clientFilter";
import { DISCOVER_PERSISTENCE_KEYS } from "../constants";
import {
  buildClientSortOptions,
  sortDiscoverResults,
  type ClientSortKey,
} from "../utils/clientSort";
import { DiscoverFilters } from "./DiscoverFilters";
import { DiscoverResults, type RecommendationInfo } from "./DiscoverResults";

/**
 * Sort options for the Recommendations tab (default preserves recommendation
 * strength order).
 */
const SORT_OPTIONS = buildClientSortOptions("Recommended");

/**
 * Recommendation algorithm options for the Recommendations tab.
 */
const ALGORITHM_OPTIONS: Array<SortOption<DiscoverRecAlgorithm>> = [
  { id: "collaborative", label: "Community Picks" },
  { id: "metadata", label: "Similar Titles" },
];

/**
 * Props for the RecommendationsTab component.
 */
interface RecommendationsTabProps {
  /** The current recommendation filter state */
  filters: DiscoverFiltersState;
  /** Applies the next filter state (value or functional update) on change */
  onFiltersChange: (update: DiscoverFiltersUpdate) => void;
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
  const [sort, setSort] = usePersistedState<ClientSortKey>(
    DISCOVER_PERSISTENCE_KEYS.recommendationsSort,
    "default"
  );
  const [algorithm, setAlgorithm] = usePersistedState<DiscoverRecAlgorithm>(
    DISCOVER_PERSISTENCE_KEYS.recAlgorithm,
    "collaborative"
  );
  const username = userData?.letterboxdUsername ?? null;
  const positiveRatingThreshold =
    LetterboxdService.normalizePositiveRatingThreshold(
      userData?.letterboxdPositiveRatingThreshold,
    );

  const { recommendations, loading, error } = useLetterboxdRecommendations(
    username,
    positiveRatingThreshold,
    true,
    algorithm,
  );
  const { genres, genresById, loading: genresLoading } = useGenres("movie");
  const libraryTmdbIds = useLibraryTmdbIds();
  const addToLibrary = useAddToLibrary();

  const results = useMemo<TmdbDiscoverMovieResult[]>(() => {
    const filtered = recommendations
      .filter(
        (recommendation) =>
          !libraryTmdbIds.has(recommendation.movie.id) &&
          matchesDiscoverFilters(recommendation.movie, filters),
      )
      .map((recommendation) => recommendation.movie);
    return sortDiscoverResults(filtered, sort);
  }, [recommendations, libraryTmdbIds, filters, sort]);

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
        showLength={false}
        showSearch={false}
      />

      <div className="discover__notice">
        <i className="fas fa-circle-info" aria-hidden="true" />
        <span className="discover__notice-text">
          Built from your latest 50 Letterboxd ratings: films you rated{" "}
          {positiveRatingThreshold.toFixed(1)}★ or higher are used as seeds to
          find movies you might like.
        </span>
        <Link
          className="discover__notice-link"
          to={`${ROUTES.PROFILE}?tab=integrations`}
        >
          <i className="fas fa-sliders" aria-hidden="true" />
          <span>Configure</span>
        </Link>
      </div>

      {!loading && !error && results.length > 0 && (
        <div className="discover__toolbar">
          {/* Post-filter count against the loaded total: "24 of 50 titles" when
              filters (or library ownership) hide some recommendations, "50
              titles" when they hide none. A live region so screen readers
              announce filter changes. */}
          <span className="discover__count" role="status">
            {results.length < recommendations.length
              ? `${results.length.toLocaleString()} of ${recommendations.length.toLocaleString()} titles`
              : `${recommendations.length.toLocaleString()} titles`}
          </span>
          <SortMenu options={SORT_OPTIONS} value={sort} onChange={setSort} />
          <SortMenu options={ALGORITHM_OPTIONS} value={algorithm ?? "collaborative"} onChange={setAlgorithm} label="Algorithm" />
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
            key={sort}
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

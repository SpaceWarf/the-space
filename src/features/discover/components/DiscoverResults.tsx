import { Poster } from "../../../components/poster";
import type { ScoredDiscoverResult } from "../../../state/discover";
import type { TmdbGenre } from "../../../state/tmdb";
import { discoverResultToItem } from "../utils/discoverMapper";
import "../styles/discover-results.scss";

/**
 * Props for the DiscoverResults component.
 */
interface DiscoverResultsProps {
  /** The scored, ordered results to display */
  results: ScoredDiscoverResult[];
  /** Lookup of genre id to genre object for resolving result genres */
  genresById: ReadonlyMap<number, TmdbGenre>;
  /** The current user's id (for the synthetic Item.userId) */
  userId: string;
  /** Whether personalization metadata should be shown on cards */
  personalized: boolean;
  /** Whether to show the base and weight scoring badges */
  showScoreDetails: boolean;
  /** Handler for adding a result to the user's library */
  onAddToLibrary: (tmdbId: number, mediaType: "movie" | "tv") => Promise<void>;
}

/**
 * Renders the Discover results as a responsive grid of posters, with optional
 * personalization badges (match percentage and "recommended by" caption).
 */
export function DiscoverResults({
  results,
  genresById,
  userId,
  personalized,
  showScoreDetails,
  onAddToLibrary,
}: DiscoverResultsProps) {
  return (
    <div className="discover-results">
      {results.map((scored) => {
        const item = discoverResultToItem(scored.result, genresById, userId);
        const showMatch =
          personalized && scored.matchPercent !== null;
        const showBase =
          personalized && showScoreDetails && scored.basePercent !== null;
        const showWeight =
          personalized && showScoreDetails && scored.weight !== null;
        const showRecommendedBy =
          personalized && scored.recommendedByCount > 0;

        return (
          <div key={scored.result.id} className="discover-results__card">
            {(showMatch || showBase || showWeight || showRecommendedBy) && (
              <div className="discover-results__badges">
                <div className="discover-results__badge-row">
                  {showMatch && (
                    <span className="discover-results__badge discover-results__badge--match">
                      {scored.matchPercent}% match
                    </span>
                  )}
                  {showRecommendedBy && (
                    <span
                      className="discover-results__badge discover-results__badge--favorites"
                      title={
                        scored.recommendedBy.length > 0
                          ? `Recommended because you rated these highly: ${scored.recommendedBy.join(
                              ", "
                            )}`
                          : `${scored.recommendedByCount} of the films you rated highly on Letterboxd list this as a similar movie`
                      }
                    >
                      <i className="fas fa-heart" aria-hidden="true" />
                      {scored.recommendedByCount}
                    </span>
                  )}
                </div>
                {showBase && (
                  <span
                    className="discover-results__badge discover-results__badge--base"
                    title="Base popularity (TMDB rank percentile)"
                  >
                    {scored.basePercent} base
                  </span>
                )}
                {showWeight && (
                  <span
                    className="discover-results__badge discover-results__badge--weight"
                    title="Overall ranking weight (affinity + base)"
                  >
                    {scored.weight} weight
                  </span>
                )}
              </div>
            )}
            <Poster
              item={item}
              onAddToLibrary={onAddToLibrary}
              enableAdminLock={false}
            />
          </div>
        );
      })}
    </div>
  );
}

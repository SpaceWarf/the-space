import { Poster } from "../../../components/poster";
import type {
  TmdbDiscoverMovieResult,
  TmdbGenre,
} from "../../../state/tmdb";
import { discoverResultToItem } from "../utils/discoverMapper";
import "../styles/discover-results.scss";

/**
 * Per-movie recommendation attribution used to render the heart badge.
 */
export interface RecommendationInfo {
  /** How many of the user's favorites recommended this movie */
  count: number;
  /** Titles of the favorites that recommended it */
  seeds: string[];
}

/**
 * Props for the DiscoverResults component.
 */
interface DiscoverResultsProps {
  /** The results to display (in order) */
  results: TmdbDiscoverMovieResult[];
  /** Lookup of genre id to genre object for resolving result genres */
  genresById: ReadonlyMap<number, TmdbGenre>;
  /** The current user's id (for the synthetic Item.userId) */
  userId: string;
  /** Handler for adding a result to the user's library */
  onAddToLibrary: (tmdbId: number, mediaType: "movie" | "tv") => Promise<void>;
  /**
   * Optional recommendation attribution keyed by TMDB id. When present for a
   * result, a heart badge with the count (and source films in its tooltip) is
   * shown.
   */
  recommendationInfo?: ReadonlyMap<number, RecommendationInfo>;
  /**
   * TMDB ids already in the user's library. Results in this set do not show the
   * "Add to Library" action.
   */
  libraryTmdbIds?: ReadonlySet<number>;
}

/**
 * Renders the Discover results as a responsive grid of posters, optionally with
 * a heart badge attributing each movie to the user's favorites.
 */
export function DiscoverResults({
  results,
  genresById,
  userId,
  onAddToLibrary,
  recommendationInfo,
  libraryTmdbIds,
}: DiscoverResultsProps) {
  return (
    <div className="discover-results">
      {results.map((result) => {
        const info = recommendationInfo?.get(result.id);
        const inLibrary = libraryTmdbIds?.has(result.id) ?? false;
        return (
          <div key={result.id} className="discover-results__card">
            {info && info.count > 0 && (
              <div className="discover-results__badges">
                <span
                  className="discover-results__badge discover-results__badge--favorites"
                  title={`Recommended because you rated these highly: ${info.seeds.join(
                    ", "
                  )}`}
                >
                  <i className="fas fa-heart" aria-hidden="true" />
                  {info.count}
                </span>
              </div>
            )}
            <Poster
              item={discoverResultToItem(result, genresById, userId)}
              onAddToLibrary={onAddToLibrary}
              enableAdminLock={false}
              inLibrary={inLibrary}
            />
          </div>
        );
      })}
    </div>
  );
}

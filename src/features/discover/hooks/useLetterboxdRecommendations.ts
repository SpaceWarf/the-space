import { useEffect, useState } from "react";
import { LetterboxdService } from "../../../services/letterboxd";
import { TmdbService } from "../../../services/tmdb";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";

/**
 * Recommendation algorithms available to the user.
 */
export type DiscoverRecAlgorithm = "collaborative" | "metadata";

/**
 * Recommendations considered per seed.
 */
const MAX_RECS_PER_SEED = 5;

/**
 * A recommended movie together with which Letterboxd favorites generated it.
 */
export interface LetterboxdRecommendation {
  /** The recommended movie */
  movie: TmdbDiscoverMovieResult;
  /** How many highly-rated films recommended it */
  recommendedByCount: number;
  /** Titles of the highly-rated films that recommended it */
  recommendedBy: string[];
}

/**
 * Session cache of built recommendation lists, keyed by normalized username, so
 * toggling the view does not re-fetch the RSS feed and recommendation graph.
 */
const recommendationsCache = new Map<string, LetterboxdRecommendation[]>();

/**
 * Return shape for the useLetterboxdRecommendations hook.
 */
interface UseLetterboxdRecommendationsResult {
  /**
   * Recommended movies (deduped) with their source favorites, ordered by how
   * many favorites recommended each.
   */
  recommendations: LetterboxdRecommendation[];
  /** Whether the recommendations are currently being built */
  loading: boolean;
  /** Error message if the recommendations failed to build */
  error: string | null;
}

/**
 * Builds a Letterboxd-derived recommendations list for the given username by
 * reading the public RSS feed, taking the highly-rated films (rated at or above
 * the given positive-rating threshold) as seeds, and unioning their TMDB
 * recommendations (excluding films already rated on Letterboxd). Results are
 * cached per username, threshold, and algorithm for the session.
 *
 * @param username - The member's Letterboxd username (or null/empty)
 * @param positiveRatingThreshold - Minimum star rating (0.5 - 5) for a film to
 *   be used as a recommendation seed
 * @param enabled - Whether the recommendations view is active
 * @param algorithm - The recommendation algorithm to use ("collaborative" or "metadata")
 * @returns The recommendations and loading/error state
 */
export function useLetterboxdRecommendations(
  username: string | null | undefined,
  positiveRatingThreshold: number,
  enabled: boolean,
  algorithm: DiscoverRecAlgorithm = "collaborative",
): UseLetterboxdRecommendationsResult {
  const [recommendations, setRecommendations] = useState<
    LetterboxdRecommendation[]
  >([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = username ? username.trim() : "";
    const threshold = LetterboxdService.normalizePositiveRatingThreshold(
      positiveRatingThreshold,
    );

    if (!enabled || !trimmed) {
      setError(null);
      setLoading(false);
      return;
    }

    // Include the threshold and algorithm in the cache key so changing them rebuilds the list.
    const cacheKey = `${trimmed.toLowerCase()}::${threshold}::${algorithm}`;
    const cached = recommendationsCache.get(cacheKey);
    if (cached) {
      setRecommendations(cached);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const buildRecommendations = async (): Promise<void> => {
      setLoading(true);
      setError(null);
      try {
        const ratings = await LetterboxdService.getRatings(trimmed);
        const ratedTmdbIds = new Set<number>(
          ratings.map((rating) => rating.tmdbId),
        );
        const seeds = ratings.filter(
          (rating) => rating.rating >= threshold,
        );

        const seedResponses = await Promise.all(
          seeds.map(async (seed) => {
            try {
              const response =
                algorithm === "collaborative"
                  ? await TmdbService.getMovieRecommendations(seed.tmdbId)
                  : await TmdbService.getSimilar(seed.tmdbId);
              return {
                seed,
                recs: response.results.slice(0, MAX_RECS_PER_SEED),
              };
            } catch {
              return { seed, recs: [] };
            }
          }),
        );

        if (cancelled) {
          return;
        }

        // Union the recommendations, tracking which favorites recommend each so
        // the list can be ordered by recommendation strength and attributed.
        const byTmdbId = new Map<
          number,
          { movie: TmdbDiscoverMovieResult; seeds: string[] }
        >();
        seedResponses.forEach(({ seed, recs }) => {
          recs.forEach((rec) => {
            if (ratedTmdbIds.has(rec.id)) {
              return;
            }
            const existing = byTmdbId.get(rec.id);
            if (existing) {
              existing.seeds.push(seed.title);
            } else {
              byTmdbId.set(rec.id, { movie: rec, seeds: [seed.title] });
            }
          });
        });

        const ordered: LetterboxdRecommendation[] = Array.from(
          byTmdbId.values(),
        )
          .map((entry) => ({
            movie: entry.movie,
            recommendedByCount: entry.seeds.length,
            recommendedBy: entry.seeds,
          }))
          .sort((a, b) => {
            if (b.recommendedByCount !== a.recommendedByCount) {
              return b.recommendedByCount - a.recommendedByCount;
            }
            return b.movie.vote_average - a.movie.vote_average;
          });

        recommendationsCache.set(cacheKey, ordered);
        setRecommendations(ordered);
      } catch (err) {
        if (!cancelled) {
          setError(ErrorHandler.getUserMessage(err));
          setRecommendations([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    buildRecommendations();

    return () => {
      cancelled = true;
    };
  }, [username, positiveRatingThreshold, enabled, algorithm]);

  return { recommendations, loading, error };
}

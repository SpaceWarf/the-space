import type { LetterboxdRating } from "../../../services/letterboxd";
import type {
  ScoredDiscoverResult,
  TasteProfile,
} from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";

/**
 * Letterboxd ratings use a 0.5 - 5 star scale.
 */
const MAX_STAR_RATING = 5;

/**
 * Films rated at or above this threshold are treated as positive seeds.
 */
const POSITIVE_RATING_THRESHOLD = 3.5;

/**
 * Films rated at or below this threshold are treated as negative seeds.
 */
const NEGATIVE_RATING_THRESHOLD = 2;

/**
 * Caps on how many seeds to expand into recommendation calls, to bound the
 * number of TMDB requests per personalization run.
 */
const MAX_POSITIVE_SEEDS = 15;
const MAX_NEGATIVE_SEEDS = 8;

/**
 * Only the first N recommendations per seed contribute, with a rank decay so
 * earlier (stronger) recommendations count for more.
 */
const MAX_RECS_PER_SEED = 20;

/**
 * Relative weights applied to each normalized scoring component.
 */
const BASE_WEIGHT = 1;
const RECOMMENDATION_WEIGHT = 3;
const GENRE_WEIGHT = 1.5;

/**
 * Dampening factor applied to genre affinity contributions so a seed's genres
 * do not overwhelm direct recommendation signal.
 */
const GENRE_CONTRIBUTION_FACTOR = 0.25;

/**
 * A seed film paired with the recommendations TMDB returned for it.
 */
export interface SeedRecommendations {
  /** The seed rating from Letterboxd */
  seed: LetterboxdRating;
  /** The recommendations TMDB returned for the seed */
  recommendations: TmdbDiscoverMovieResult[];
}

/**
 * Splits a member's ratings into positive and negative seeds, each capped and
 * sorted by signal strength (highest-rated positives, lowest-rated negatives).
 * @param ratings - All parsed Letterboxd ratings
 * @returns The selected positive and negative seeds
 */
export function selectSeeds(ratings: readonly LetterboxdRating[]): {
  positive: LetterboxdRating[];
  negative: LetterboxdRating[];
} {
  const positive = ratings
    .filter((rating) => rating.rating >= POSITIVE_RATING_THRESHOLD)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, MAX_POSITIVE_SEEDS);

  const negative = ratings
    .filter((rating) => rating.rating <= NEGATIVE_RATING_THRESHOLD)
    .sort((a, b) => a.rating - b.rating)
    .slice(0, MAX_NEGATIVE_SEEDS);

  return { positive, negative };
}

/**
 * Rank decay weight for a recommendation at a given list position.
 * @param index - Zero-based position in the seed's recommendation list
 * @returns A decay weight in (0, 1]
 */
function rankWeight(index: number): number {
  return 1 / (index + 1);
}

/**
 * Builds an aggregated taste profile from a member's ratings and the
 * recommendations fetched for their positive and negative seeds.
 *
 * Positive seeds add to recommendation and genre affinity scores; negative
 * seeds subtract from them (negative signal). The "recommended by" count only
 * reflects positive seeds.
 *
 * @param params - The ratings and seed recommendation sets
 * @returns The aggregated taste profile
 */
export function buildTasteProfile(params: {
  ratings: readonly LetterboxdRating[];
  positive: readonly SeedRecommendations[];
  negative: readonly SeedRecommendations[];
}): TasteProfile {
  const { ratings, positive, negative } = params;

  const ratedTmdbIds = new Set<number>(
    ratings.map((rating) => rating.tmdbId)
  );
  const recommendationScoreByTmdbId = new Map<number, number>();
  const recommendedByCountByTmdbId = new Map<number, number>();
  const genreAffinityByGenreId = new Map<number, number>();

  /**
   * Applies one seed's recommendations to the accumulators.
   * @param entry - The seed and its recommendations
   * @param sign - +1 for positive seeds, -1 for negative seeds
   * @param countsTowardRecommendedBy - Whether to bump the "recommended by" count
   */
  const applySeed = (
    entry: SeedRecommendations,
    sign: number,
    countsTowardRecommendedBy: boolean
  ): void => {
    const seedWeight = (entry.seed.rating / MAX_STAR_RATING) * sign;
    const recs = entry.recommendations.slice(0, MAX_RECS_PER_SEED);

    recs.forEach((rec, index) => {
      const weight = seedWeight * rankWeight(index);

      const currentScore = recommendationScoreByTmdbId.get(rec.id) ?? 0;
      recommendationScoreByTmdbId.set(rec.id, currentScore + weight);

      if (countsTowardRecommendedBy) {
        const currentCount = recommendedByCountByTmdbId.get(rec.id) ?? 0;
        recommendedByCountByTmdbId.set(rec.id, currentCount + 1);
      }

      rec.genre_ids.forEach((genreId) => {
        const currentAffinity = genreAffinityByGenreId.get(genreId) ?? 0;
        genreAffinityByGenreId.set(
          genreId,
          currentAffinity + weight * GENRE_CONTRIBUTION_FACTOR
        );
      });
    });
  };

  positive.forEach((entry) => applySeed(entry, 1, true));
  // Negative seeds use a positive rating value but subtract via the sign so
  // that strongly-disliked films (low rating) still produce a meaningful
  // penalty proportional to how much they were disliked.
  negative.forEach((entry) => {
    const dislikeStrength =
      (MAX_STAR_RATING - entry.seed.rating) / MAX_STAR_RATING;
    applySeed(
      {
        seed: { ...entry.seed, rating: dislikeStrength * MAX_STAR_RATING },
        recommendations: entry.recommendations,
      },
      -1,
      false
    );
  });

  return {
    ratedCount: ratings.length,
    ratedTmdbIds,
    recommendationScoreByTmdbId,
    recommendedByCountByTmdbId,
    genreAffinityByGenreId,
  };
}

/**
 * Sums the taste-profile genre affinity for a result's genres.
 * @param result - The discover result
 * @param profile - The taste profile
 * @returns The summed genre affinity (may be negative)
 */
function genreAffinityFor(
  result: TmdbDiscoverMovieResult,
  profile: TasteProfile
): number {
  return result.genre_ids.reduce((sum, genreId) => {
    return sum + (profile.genreAffinityByGenreId.get(genreId) ?? 0);
  }, 0);
}

/**
 * Scores and ranks discover results, optionally personalizing with a taste
 * profile, and removes any excluded titles (already watched / in library).
 *
 * @param params - The results, optional profile, exclusions, and mode
 * @returns The scored results sorted by descending score
 */
export function scoreDiscoverResults(params: {
  results: readonly TmdbDiscoverMovieResult[];
  profile: TasteProfile | null;
  excludedTmdbIds: ReadonlySet<number>;
  personalize: boolean;
}): ScoredDiscoverResult[] {
  const { results, profile, excludedTmdbIds, personalize } = params;

  const visible = results.filter(
    (result) => !excludedTmdbIds.has(result.id)
  );

  const usePersonalization = personalize && profile !== null;

  // Pre-compute raw personalization components so they can be normalized.
  const rawRecScores: number[] = visible.map((result) =>
    usePersonalization
      ? profile.recommendationScoreByTmdbId.get(result.id) ?? 0
      : 0
  );
  const rawGenreScores: number[] = visible.map((result) =>
    usePersonalization && profile ? genreAffinityFor(result, profile) : 0
  );

  const maxRec = Math.max(0, ...rawRecScores);
  const maxGenreAbs = Math.max(
    0,
    ...rawGenreScores.map((value) => Math.abs(value))
  );

  const scored: ScoredDiscoverResult[] = visible.map((result, index) => {
    const base = visible.length > 1 ? 1 - index / (visible.length - 1) : 1;

    if (!usePersonalization || !profile) {
      return {
        result,
        score: base,
        recommendedByCount: 0,
        matchPercent: null,
        basePercent: null,
        weight: null,
      };
    }

    const normRec = maxRec > 0 ? rawRecScores[index] / maxRec : 0;
    const normGenre = maxGenreAbs > 0 ? rawGenreScores[index] / maxGenreAbs : 0;

    const personalizationValue =
      RECOMMENDATION_WEIGHT * normRec + GENRE_WEIGHT * normGenre;
    const score = BASE_WEIGHT * base + personalizationValue;

    return {
      result,
      score,
      recommendedByCount:
        profile.recommendedByCountByTmdbId.get(result.id) ?? 0,
      // matchPercent is filled in after we know the personalization range.
      matchPercent: personalizationValue,
      // base is already a 0-1 rank percentile across the set.
      basePercent: Math.round(base * 100),
      // weight is filled in after we know the overall score range.
      weight: null,
    };
  });

  // Rescale relative metrics across the set into 0-100 values.
  if (usePersonalization) {
    // matchPercent: the affinity component only.
    const personalizationValues = scored
      .map((entry) => entry.matchPercent)
      .filter((value): value is number => value !== null);
    const minMatch = Math.min(...personalizationValues);
    const maxMatch = Math.max(...personalizationValues);
    const matchRange = maxMatch - minMatch;

    // weight: the overall sort score (affinity + base popularity).
    const scores = scored.map((entry) => entry.score);
    const minScore = Math.min(...scores);
    const maxScore = Math.max(...scores);
    const scoreRange = maxScore - minScore;

    scored.forEach((entry) => {
      if (entry.matchPercent !== null) {
        entry.matchPercent =
          matchRange > 0
            ? Math.round(((entry.matchPercent - minMatch) / matchRange) * 100)
            : null;
      }
      entry.weight =
        scoreRange > 0
          ? Math.round(((entry.score - minScore) / scoreRange) * 100)
          : 100;
    });
  }

  return scored.sort((a, b) => b.score - a.score);
}

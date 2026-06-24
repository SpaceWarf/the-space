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
const POSITIVE_RATING_THRESHOLD = 4;

/**
 * Films rated at or below this threshold are treated as negative seeds.
 */
const NEGATIVE_RATING_THRESHOLD = 3;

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
 * Percentile (0-1) of recommendation scores used as the normalization
 * reference. A movie whose recommendation score reaches this reference is
 * treated as a strong (100%) recommendation. The median is used because the
 * strongest cross-recommended films are usually already watched/excluded, so
 * Discover candidates sit in the lower part of the distribution.
 */
const RECOMMENDATION_REFERENCE_PERCENTILE = 0.5;

/**
 * Personalization value that maps to a 100% match. Anchored to the
 * recommendation weight alone, so a strongly-recommended film reaches ~100%
 * even without a genre boost (genre then pushes weaker matches up).
 */
const MATCH_FULL_SCORE = RECOMMENDATION_WEIGHT;

/**
 * Exponent applied to the match ratio to de-skew the distribution (values < 1
 * lift mid/low matches upward). 1 would be linear.
 */
const MATCH_CURVE_EXPONENT = 0.7;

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
 * Splits a member's ratings into positive and negative seeds (no cap): every
 * film rated >= 4 stars is a positive seed, every film rated <= 2 stars is a
 * negative seed.
 * @param ratings - All parsed Letterboxd ratings
 * @returns The selected positive and negative seeds
 */
export function selectSeeds(ratings: readonly LetterboxdRating[]): {
  positive: LetterboxdRating[];
  negative: LetterboxdRating[];
} {
  const positive = ratings.filter(
    (rating) => rating.rating >= POSITIVE_RATING_THRESHOLD
  );
  const negative = ratings.filter(
    (rating) => rating.rating <= NEGATIVE_RATING_THRESHOLD
  );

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
  const recommendedBySeedsByTmdbId = new Map<number, string[]>();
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
        const seedTitles = recommendedBySeedsByTmdbId.get(rec.id) ?? [];
        seedTitles.push(entry.seed.title);
        recommendedBySeedsByTmdbId.set(rec.id, seedTitles);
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

  // Absolute normalization references derived from the profile itself, so a
  // movie's match score depends only on the profile (not the batch it is in).
  // Recommendation scores are long-tailed (a few films are recommended by many
  // favorites), so use a high percentile rather than the max as the reference.
  const positiveRecScores = Array.from(recommendationScoreByTmdbId.values())
    .filter((value) => value > 0)
    .sort((a, b) => a - b);
  const recommendationReference =
    positiveRecScores.length > 0
      ? positiveRecScores[
          Math.min(
            positiveRecScores.length - 1,
            Math.floor(
              positiveRecScores.length * RECOMMENDATION_REFERENCE_PERCENTILE
            )
          )
        ]
      : 0;
  const genreReference = Math.max(
    0,
    ...Array.from(genreAffinityByGenreId.values()).map((value) =>
      Math.abs(value)
    )
  );

  return {
    ratedCount: ratings.length,
    ratedTmdbIds,
    recommendationScoreByTmdbId,
    recommendedByCountByTmdbId,
    recommendedBySeedsByTmdbId,
    genreAffinityByGenreId,
    recommendationReference,
    genreReference,
  };
}

/**
 * Computes a result's genre affinity, normalized against the profile's strongest
 * genre and averaged over the result's genres, yielding a value in [-1, 1] that
 * does not depend on the surrounding batch.
 * @param result - The discover result
 * @param profile - The taste profile
 * @returns The normalized average genre affinity in [-1, 1]
 */
function normalizedGenreAffinity(
  result: TmdbDiscoverMovieResult,
  profile: TasteProfile
): number {
  if (result.genre_ids.length === 0 || profile.genreReference <= 0) {
    return 0;
  }
  const sum = result.genre_ids.reduce((acc, genreId) => {
    const affinity = profile.genreAffinityByGenreId.get(genreId) ?? 0;
    return acc + affinity / profile.genreReference;
  }, 0);
  return sum / result.genre_ids.length;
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

  const scored: ScoredDiscoverResult[] = visible.map((result, index) => {
    const base = visible.length > 1 ? 1 - index / (visible.length - 1) : 1;

    if (!usePersonalization || !profile) {
      return {
        result,
        score: base,
        recommendedByCount: 0,
        recommendedBy: [],
        matchPercent: null,
        basePercent: null,
        weight: null,
      };
    }

    // Absolute, profile-relative normalization (not batch-relative).
    const rawRec = profile.recommendationScoreByTmdbId.get(result.id) ?? 0;
    const normRec =
      profile.recommendationReference > 0
        ? Math.max(-1, Math.min(1, rawRec / profile.recommendationReference))
        : 0;
    const normGenre = normalizedGenreAffinity(result, profile);

    const personalizationValue =
      RECOMMENDATION_WEIGHT * normRec + GENRE_WEIGHT * normGenre;
    const score = BASE_WEIGHT * base + personalizationValue;

    // Map onto an absolute 0-100 match, de-skewed with a gentle curve.
    const matchRatio = Math.max(
      0,
      Math.min(1, personalizationValue / MATCH_FULL_SCORE)
    );
    const matchPercent = Math.round(
      Math.pow(matchRatio, MATCH_CURVE_EXPONENT) * 100
    );

    return {
      result,
      score,
      recommendedByCount:
        profile.recommendedByCountByTmdbId.get(result.id) ?? 0,
      recommendedBy: profile.recommendedBySeedsByTmdbId.get(result.id) ?? [],
      matchPercent,
      // base is a 0-1 rank percentile across the set.
      basePercent: Math.round(base * 100),
      // weight is filled in after we know the overall score range.
      weight: null,
    };
  });

  // weight is a sort-order indicator, so it stays relative to the batch.
  if (usePersonalization) {
    const scores = scored.map((entry) => entry.score);
    const minScore = Math.min(...scores);
    const maxScore = Math.max(...scores);
    const scoreRange = maxScore - minScore;

    scored.forEach((entry) => {
      entry.weight =
        scoreRange > 0
          ? Math.round(((entry.score - minScore) / scoreRange) * 100)
          : 100;
    });
  }

  return scored.sort((a, b) => b.score - a.score);
}

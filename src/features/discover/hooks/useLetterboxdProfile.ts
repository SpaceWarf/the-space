import { useEffect, useState } from "react";
import { LetterboxdService } from "../../../services/letterboxd";
import { TmdbService } from "../../../services/tmdb";
import type { TasteProfile } from "../../../state/discover";
import { ErrorHandler } from "../../../utils/errorHandler";
import {
  buildTasteProfile,
  selectSeeds,
  type SeedRecommendations,
} from "../utils/tasteProfile";
import type { LetterboxdRating } from "../../../services/letterboxd";

/**
 * Session cache of built taste profiles, keyed by normalized username, so
 * switching tabs does not re-fetch the RSS feed and recommendation graph.
 */
const profileCache = new Map<string, TasteProfile>();

/**
 * Return shape for the useLetterboxdProfile hook.
 */
interface UseLetterboxdProfileResult {
  /** The built taste profile, or null when unavailable/disabled */
  profile: TasteProfile | null;
  /** Whether the profile is currently being built */
  loading: boolean;
  /** Error message if the profile failed to build */
  error: string | null;
}

/**
 * Fetches the TMDB recommendations for a set of seeds, tolerating individual
 * failures so one bad request does not discard the entire profile.
 * @param seeds - The seed ratings to expand
 * @returns The seeds paired with their recommendations
 */
async function fetchSeedRecommendations(
  seeds: readonly LetterboxdRating[]
): Promise<SeedRecommendations[]> {
  return Promise.all(
    seeds.map(async (seed) => {
      try {
        const response = await TmdbService.getMovieRecommendations(seed.tmdbId);
        return { seed, recommendations: response.results };
      } catch {
        return { seed, recommendations: [] };
      }
    })
  );
}

/**
 * Builds a Letterboxd-derived taste profile for the given username by reading
 * the public RSS feed and expanding seeds through the TMDB recommendations
 * graph. Results are cached per username for the session.
 *
 * @param username - The member's Letterboxd username (or null/empty)
 * @param enabled - Whether personalization is active
 * @returns The taste profile and loading/error state
 */
export function useLetterboxdProfile(
  username: string | null | undefined,
  enabled: boolean
): UseLetterboxdProfileResult {
  const [profile, setProfile] = useState<TasteProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = username ? username.trim() : "";

    if (!enabled || !trimmed) {
      setProfile(null);
      setError(null);
      setLoading(false);
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = profileCache.get(cacheKey);
    if (cached) {
      setProfile(cached);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const buildProfile = async (): Promise<void> => {
      setLoading(true);
      setError(null);
      try {
        const ratings = await LetterboxdService.getRatings(trimmed);
        const { positive, negative } = selectSeeds(ratings);
        const [positiveRecs, negativeRecs] = await Promise.all([
          fetchSeedRecommendations(positive),
          fetchSeedRecommendations(negative),
        ]);
        const built = buildTasteProfile({
          ratings,
          positive: positiveRecs,
          negative: negativeRecs,
        });
        profileCache.set(cacheKey, built);
        if (!cancelled) {
          setProfile(built);
        }
      } catch (err) {
        if (!cancelled) {
          setError(ErrorHandler.getUserMessage(err));
          setProfile(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    buildProfile();

    return () => {
      cancelled = true;
    };
  }, [username, enabled]);

  return { profile, loading, error };
}

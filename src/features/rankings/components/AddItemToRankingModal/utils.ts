import { TmdbService } from "../../../../services/tmdb";
import type { TmdbMultiSearchResult } from "../../../../state/tmdb";

/**
 * Gets poster URL for a search result
 */
export const getPosterUrl = (result: TmdbMultiSearchResult): string =>
  result.poster_path ? TmdbService.getImageUrl(result.poster_path) : "";

/**
 * Gets title for a search result
 */
export const getTitle = (result: TmdbMultiSearchResult): string =>
  result.title || result.name || "";

/**
 * Gets media type display text
 */
export const getMediaTypeDisplay = (result: TmdbMultiSearchResult): string =>
  result.media_type === "movie" ? "Movie" : "TV Series";

/**
 * Gets year for a search result
 */
export const getYear = (result: TmdbMultiSearchResult): string | null => {
  const dateString = result.release_date || result.first_air_date;
  return dateString ? dateString.substring(0, 4) : null;
};

/**
 * Gets vote average for a search result
 */
export const getVoteAverage = (result: TmdbMultiSearchResult): number | null =>
  result.vote_average && result.vote_average > 0 ? result.vote_average : null;

/**
 * Formats currency for display
 */
export const formatCurrency = (amount: number | undefined): string => {
  if (!amount || amount === 0) {
    return "N/A";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};


import type { TmdbEnrichedItem } from "../../state/tmdb";

/**
 * Checks whether an item (or any of its selected seasons) is in the library
 */
export function isInLibrary(
  item: TmdbEnrichedItem,
  selectedSeasons: number[],
  libraryItems: Array<{
    tmdbId: number;
    mediaType: string;
    seasonNumber?: number;
  }>
): boolean {
  if (item.mediaType === "movie") {
    return libraryItems.some(
      (entry) => entry.tmdbId === item.tmdbId && entry.mediaType === "movie"
    );
  }
  if (selectedSeasons.length === 0) {
    return false;
  }
  return selectedSeasons.some((seasonNumber) =>
    libraryItems.some(
      (entry) =>
        entry.tmdbId === item.tmdbId &&
        entry.mediaType === "tv" &&
        entry.seasonNumber === seasonNumber
    )
  );
}

/**
 * Formats date for display
 */
export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) {
    return "N/A";
  }
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return dateString;
  }
}

/**
 * Formats runtime for display
 */
export function formatRuntime(minutes: number | undefined): string {
  if (!minutes) {
    return "N/A";
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${mins}m`;
}

/**
 * Formats currency for display
 */
export function formatCurrency(amount: number | undefined): string {
  if (!amount || amount === 0) {
    return "N/A";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}


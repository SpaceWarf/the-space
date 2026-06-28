import { ErrorHandler } from "../utils/errorHandler";
import { serverSideGet } from "./functions";

/**
 * A single rated film parsed from a user's Letterboxd RSS feed.
 */
export interface LetterboxdRating {
  /** TMDB movie id (from the feed's <tmdb:movieId> element) */
  tmdbId: number;
  /** Member rating on a 0.5 - 5 star scale */
  rating: number;
  /** Film title */
  title: string;
  /** Release year of the film */
  year: number;
  /** ISO date the film was watched (from <letterboxd:watchedDate>), if present */
  watchedAt: string | null;
}

/**
 * Result of verifying/loading a Letterboxd account from its public RSS feed.
 */
export interface LetterboxdVerifyResult {
  /** Number of rated films found in the feed */
  ratedCount: number;
  /** The parsed rated films */
  ratings: LetterboxdRating[];
}

/**
 * Letterboxd does not offer a generally-available public API, so this service
 * reads a member's public RSS feed (which embeds the TMDB id and member rating
 * for each entry). The feed is fetched through the Cloud Function proxy to
 * avoid CORS restrictions, then parsed client-side.
 */
export class LetterboxdService {
  /** Base URL for a member's public RSS feed */
  private static readonly RSS_BASE_URL = "https://letterboxd.com";

  /** Lowest possible Letterboxd member rating (half a star). */
  static readonly MIN_RATING = 0.5;

  /** Highest possible Letterboxd member rating (five stars). */
  static readonly MAX_RATING = 5;

  /** Increment between adjacent Letterboxd ratings (half-star steps). */
  static readonly RATING_STEP = 0.5;

  /**
   * Default positive-rating threshold used when a user has not configured their
   * own. Films rated at or above this value are used as recommendation seeds.
   */
  static readonly DEFAULT_POSITIVE_RATING_THRESHOLD = 3.5;

  /**
   * Normalizes a (possibly missing or invalid) stored positive-rating threshold
   * into a usable value. Non-finite values fall back to
   * {@link LetterboxdService.DEFAULT_POSITIVE_RATING_THRESHOLD}; in-range values
   * are snapped to the nearest valid half-star step and clamped to the
   * 0.5 - 5 star range.
   *
   * @param value - The stored threshold, if any
   * @returns A valid threshold within the Letterboxd rating range
   */
  static normalizePositiveRatingThreshold(
    value: number | null | undefined,
  ): number {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return this.DEFAULT_POSITIVE_RATING_THRESHOLD;
    }

    const clamped = Math.min(Math.max(value, this.MIN_RATING), this.MAX_RATING);

    // Snap to the nearest half-star to keep the value on the rating scale.
    const snapped = Math.round(clamped / this.RATING_STEP) * this.RATING_STEP;
    return Number(snapped.toFixed(1));
  }

  /**
   * Builds the ordered list of selectable positive-rating threshold options
   * (every half-star from {@link LetterboxdService.MIN_RATING} to
   * {@link LetterboxdService.MAX_RATING}, inclusive).
   *
   * @returns The selectable threshold values, ascending
   */
  static getPositiveRatingThresholdOptions(): number[] {
    const options: number[] = [];
    for (
      let value = this.MIN_RATING;
      value <= this.MAX_RATING + Number.EPSILON;
      value += this.RATING_STEP
    ) {
      options.push(Number(value.toFixed(1)));
    }
    return options;
  }

  /**
   * Builds the public RSS feed URL for a given username.
   * @param username - The Letterboxd account username
   * @returns The fully-qualified RSS feed URL
   */
  private static buildRssUrl(username: string): string {
    const normalized = encodeURIComponent(username.trim().toLowerCase());
    return `${this.RSS_BASE_URL}/${normalized}/rss/`;
  }

  /**
   * Reads the text content of the first child element matching a tag name.
   * Handles namespaced tags (e.g. "tmdb:movieId", "letterboxd:memberRating")
   * by also trying the local name as a fallback.
   * @param item - The RSS <item> element
   * @param tagName - The (possibly namespaced) tag name to read
   * @returns The trimmed text content, or null if not found
   */
  private static readTag(item: Element, tagName: string): string | null {
    const direct = item.getElementsByTagName(tagName);
    if (direct.length > 0 && direct[0].textContent) {
      return direct[0].textContent.trim();
    }

    // Fallback: match on local name (after the namespace prefix) for parsers
    // that expose namespaced elements without the prefix.
    const localName = tagName.includes(":") ? tagName.split(":")[1] : tagName;
    const all = item.getElementsByTagName("*");
    for (let index = 0; index < all.length; index += 1) {
      const element = all[index];
      if (element.localName === localName && element.textContent) {
        return element.textContent.trim();
      }
    }

    return null;
  }

  /**
   * Parses a single RSS <item> into a LetterboxdRating, or null when the item
   * is not a rated film (e.g. a list entry, or a watched film with no rating).
   * @param item - The RSS <item> element
   * @returns A parsed rating, or null if the item should be skipped
   */
  private static parseItem(item: Element): LetterboxdRating | null {
    const tmdbIdRaw = this.readTag(item, "tmdb:movieId");
    const ratingRaw = this.readTag(item, "letterboxd:memberRating");

    // Only films with both a TMDB id and a member rating are usable.
    if (!tmdbIdRaw || !ratingRaw) {
      return null;
    }

    const tmdbId = Number.parseInt(tmdbIdRaw, 10);
    const rating = Number.parseFloat(ratingRaw);
    if (!Number.isFinite(tmdbId) || !Number.isFinite(rating)) {
      return null;
    }

    const yearRaw = this.readTag(item, "letterboxd:filmYear");
    const parsedYear = yearRaw ? Number.parseInt(yearRaw, 10) : Number.NaN;
    const year = Number.isFinite(parsedYear) ? parsedYear : 0;

    const title =
      this.readTag(item, "letterboxd:filmTitle") ||
      this.readTag(item, "title") ||
      "Unknown";

    const watchedAt = this.readTag(item, "letterboxd:watchedDate");

    return {
      tmdbId,
      rating,
      title,
      year,
      watchedAt,
    };
  }

  /**
   * Parses a raw RSS XML string into a deduplicated list of rated films.
   * When the same film appears multiple times (e.g. rewatches), the most
   * recently watched entry wins.
   * @param xml - The raw RSS feed XML
   * @returns The parsed, deduplicated ratings
   * @throws Error if the XML cannot be parsed
   */
  private static parseRss(xml: string): LetterboxdRating[] {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, "text/xml");

    // DOMParser reports malformed XML via a <parsererror> node.
    const parserError = doc.getElementsByTagName("parsererror");
    if (parserError.length > 0) {
      throw new Error("Unable to parse Letterboxd RSS feed");
    }

    const items = doc.getElementsByTagName("item");
    const byTmdbId = new Map<number, LetterboxdRating>();

    for (let index = 0; index < items.length; index += 1) {
      const parsed = this.parseItem(items[index]);
      if (!parsed) {
        continue;
      }

      const existing = byTmdbId.get(parsed.tmdbId);
      if (!existing) {
        byTmdbId.set(parsed.tmdbId, parsed);
        continue;
      }

      // Keep the most recently watched entry when there are duplicates.
      const existingTime = existing.watchedAt
        ? Date.parse(existing.watchedAt)
        : 0;
      const parsedTime = parsed.watchedAt ? Date.parse(parsed.watchedAt) : 0;
      if (parsedTime >= existingTime) {
        byTmdbId.set(parsed.tmdbId, parsed);
      }
    }

    return Array.from(byTmdbId.values());
  }

  /**
   * Fetches and parses a member's rated films from their public RSS feed.
   * @param username - The Letterboxd account username
   * @returns The parsed, deduplicated ratings
   * @throws Error if the feed cannot be fetched or parsed
   */
  static async getRatings(username: string): Promise<LetterboxdRating[]> {
    const trimmed = username.trim();
    if (!trimmed) {
      throw new Error("Letterboxd username is required");
    }

    try {
      const url = this.buildRssUrl(trimmed);
      const { data } = await serverSideGet<string>(url);

      if (typeof data !== "string") {
        throw new Error("Unexpected Letterboxd RSS response");
      }

      return this.parseRss(data);
    } catch (error) {
      ErrorHandler.handle(error, "Fetch Letterboxd Ratings");
      throw error;
    }
  }

  /**
   * Verifies that a Letterboxd username resolves to a readable public feed and
   * reports how many rated films were found.
   * @param username - The Letterboxd account username
   * @returns The verification result with the rated film count and ratings
   * @throws Error if the feed cannot be fetched or parsed
   */
  static async verifyUsername(
    username: string,
  ): Promise<LetterboxdVerifyResult> {
    const ratings = await this.getRatings(username);
    return {
      ratedCount: ratings.length,
      ratings,
    };
  }
}

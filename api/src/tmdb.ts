import axios from "axios";
import { tmdbAccessToken } from "./config.js";
import { ApiError } from "./errors.js";

/**
 * TMDB upstream client. The access token lives server-side only
 * (`TMDB_ACCESS_TOKEN`); the browser never sees it. Every function maps
 * upstream failures to the shared error envelope so routes stay thin.
 */

const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const TIMEOUT_MS = 15000;
const MAX_PAGE = 500; // TMDB caps pagination at 500 pages.
const MAX_QUERY_LENGTH = 200;

export interface TmdbQuery {
  [key: string]: string | string[] | undefined;
}

/** The lazy token read, mirroring how seerrConfiguration reads its key. */
function accessToken(): string {
  return tmdbAccessToken();
}

/** Single string query value; rejects arrays and over-long input. */
function single(query: TmdbQuery, key: string): string | undefined {
  const value = query[key];
  if (value === undefined) return undefined;
  if (Array.isArray(value))
    throw new ApiError("invalid-argument", "Invalid TMDB query.");
  if (value.length > MAX_QUERY_LENGTH)
    throw new ApiError("invalid-argument", "Invalid TMDB query.");
  return value;
}

/** Rejects query keys outside the route's allow-list. */
export function rejectUnknownQuery(query: TmdbQuery, allowed: readonly string[]): void {
  for (const key of Object.keys(query)) {
    if (!allowed.includes(key))
      throw new ApiError("invalid-argument", "Invalid TMDB query.");
  }
}

/** Positive integer page, bounded by TMDB's 500-page cap. */
export function page(query: TmdbQuery): number {
  const raw = single(query, "page");
  if (raw === undefined) return 1;
  if (!/^\d{1,3}$/.test(raw))
    throw new ApiError("invalid-argument", "Invalid TMDB page.");
  const value = Number(raw);
  if (value < 1 || value > MAX_PAGE)
    throw new ApiError("invalid-argument", "Invalid TMDB page.");
  return value;
}

/** Required, non-blank search query string. */
export function requiredQuery(query: TmdbQuery): string {
  const value = single(query, "query")?.trim();
  if (!value) throw new ApiError("invalid-argument", "Invalid TMDB query.");
  return value;
}

/** Positive safe-integer TMDB id from a route param. */
export function tmdbIdParam(value: string | undefined): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0)
    throw new ApiError("invalid-argument", "Invalid TMDB id.");
  return id;
}

/** IMDb id shape (tt + 7 digits), validated before forwarding. */
export function imdbIdParam(value: string | undefined): string {
  if (!value || !/^tt\d{7}$/.test(value))
    throw new ApiError("invalid-argument", "Invalid IMDb id.");
  return value;
}

const SORT_BY = /^[a-z_]+(\.[a-z_]+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID_LIST = /^\d+(,\d+)*$/;
const PIPE_ID_LIST = /^\d+(\|\d+)*$/;
const LANGUAGE = /^[a-zA-Z]{2}(-[A-Z]{2})?$/;

/**
 * Validates and normalizes the discover query parameters. Movie and TV
 * discover accept different keys (TV has no runtime/cast filters and uses
 * first-air-date bounds), so each kind has its own allow-list.
 */
export function discoverParams(query: TmdbQuery, kind: "movie" | "tv"): Record<string, string> {
  const allowed =
    kind === "movie"
      ? ([
          "page",
          "sort_by",
          "with_genres",
          "primary_release_date.gte",
          "primary_release_date.lte",
          "vote_average.gte",
          "vote_count.gte",
          "with_runtime.gte",
          "with_runtime.lte",
          "with_original_language",
          "with_cast",
          "include_adult",
          "include_video",
          "language",
        ] as const)
      : ([
          "page",
          "sort_by",
          "with_genres",
          "first_air_date.gte",
          "first_air_date.lte",
          "vote_average.gte",
          "vote_count.gte",
          "include_adult",
          "language",
        ] as const);
  rejectUnknownQuery(query, allowed);

  const params: Record<string, string> = { page: String(page(query)) };

  const sortBy = single(query, "sort_by");
  if (sortBy !== undefined) {
    if (!SORT_BY.test(sortBy))
      throw new ApiError("invalid-argument", "Invalid TMDB sort.");
    params.sort_by = sortBy;
  }

  const genres = single(query, "with_genres");
  if (genres !== undefined) {
    if (!ID_LIST.test(genres))
      throw new ApiError("invalid-argument", "Invalid TMDB genres.");
    params.with_genres = genres;
  }

  const dateGte = single(query, kind === "movie" ? "primary_release_date.gte" : "first_air_date.gte");
  const dateLte = single(query, kind === "movie" ? "primary_release_date.lte" : "first_air_date.lte");
  if (dateGte !== undefined) {
    if (!DATE.test(dateGte))
      throw new ApiError("invalid-argument", "Invalid TMDB date.");
    params[kind === "movie" ? "primary_release_date.gte" : "first_air_date.gte"] = dateGte;
  }
  if (dateLte !== undefined) {
    if (!DATE.test(dateLte))
      throw new ApiError("invalid-argument", "Invalid TMDB date.");
    params[kind === "movie" ? "primary_release_date.lte" : "first_air_date.lte"] = dateLte;
  }

  const voteAverage = single(query, "vote_average.gte");
  if (voteAverage !== undefined) {
    // A minimum rating on TMDB's 0-10 scale; the frontend's RatingFilter only
    // emits 1-10, so bound it there rather than accepting any 1-2 digit number.
    if (!/^([1-9]|10)$/.test(voteAverage))
      throw new ApiError("invalid-argument", "Invalid TMDB rating.");
    params["vote_average.gte"] = voteAverage;
  }

  const voteCount = single(query, "vote_count.gte");
  if (voteCount !== undefined) {
    if (!/^\d{1,9}$/.test(voteCount))
      throw new ApiError("invalid-argument", "Invalid TMDB vote count.");
    params["vote_count.gte"] = voteCount;
  }

  if (kind === "movie") {
    const runtimeGte = single(query, "with_runtime.gte");
    const runtimeLte = single(query, "with_runtime.lte");
    if (runtimeGte !== undefined) {
      if (!/^\d{1,4}$/.test(runtimeGte))
        throw new ApiError("invalid-argument", "Invalid TMDB runtime.");
      params["with_runtime.gte"] = runtimeGte;
    }
    if (runtimeLte !== undefined) {
      if (!/^\d{1,4}$/.test(runtimeLte))
        throw new ApiError("invalid-argument", "Invalid TMDB runtime.");
      params["with_runtime.lte"] = runtimeLte;
    }

    const language = single(query, "with_original_language");
    if (language !== undefined) {
      if (!LANGUAGE.test(language))
        throw new ApiError("invalid-argument", "Invalid TMDB language.");
      params.with_original_language = language;
    }

    const cast = single(query, "with_cast");
    if (cast !== undefined) {
      if (!PIPE_ID_LIST.test(cast))
        throw new ApiError("invalid-argument", "Invalid TMDB cast.");
      params.with_cast = cast;
    }
  }

  // include_adult applies to both movie and TV discover; include_video is
  // movie-only (TMDB's TV discover endpoint has no include_video parameter).
  const includeAdult = single(query, "include_adult");
  if (includeAdult !== undefined) {
    if (includeAdult !== "true" && includeAdult !== "false")
      throw new ApiError("invalid-argument", "Invalid TMDB flag.");
    params.include_adult = includeAdult;
  }
  if (kind === "movie") {
    const includeVideo = single(query, "include_video");
    if (includeVideo !== undefined) {
      if (includeVideo !== "true" && includeVideo !== "false")
        throw new ApiError("invalid-argument", "Invalid TMDB flag.");
      params.include_video = includeVideo;
    }
  }

  const language = single(query, "language");
  if (language !== undefined) {
    if (!LANGUAGE.test(language))
      throw new ApiError("invalid-argument", "Invalid TMDB language.");
    params.language = language;
  }

  return params;
}

/** Optional integer year bound (search/movie's primary_release_year). */
export function yearParam(query: TmdbQuery): string | undefined {
  const raw = single(query, "primary_release_year");
  if (raw === undefined) return undefined;
  if (!/^\d{4}$/.test(raw))
    throw new ApiError("invalid-argument", "Invalid TMDB year.");
  return raw;
}

/**
 * Performs an authenticated TMDB GET and returns the parsed JSON body.
 * Upstream failures (network, 4xx, 5xx) all surface as `unavailable`,
 * matching how the Seerr routes treat an unreachable upstream.
 */
export async function tmdbGet(
  path: string,
  params: Record<string, string>,
): Promise<unknown> {
  try {
    // Read the token inside the try so a missing/blank configuration surfaces
    // as the same `unavailable` envelope as an upstream failure, never a crash.
    const token = accessToken();
    const response = await axios.get<unknown>(`${TMDB_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      params,
      timeout: TIMEOUT_MS,
      maxRedirects: 0,
    });
    return response.data;
  } catch {
    // Never leak upstream error bodies or the token to the client.
    throw new ApiError("unavailable", "TMDB is unavailable.");
  }
}
/**
 * Environment-backed configuration for the API. Read lazily per request so
 * tests can swap process.env between cases, mirroring how the Cloud
 * Functions read their secrets at call time.
 */

export interface SeerrConfig {
  base: string;
  headers: Record<string, string>;
  timeout: number;
  maxRedirects: number;
}

export interface SonarrConfig {
  base: string;
  headers: Record<string, string>;
  timeout: number;
  maxRedirects: number;
}

function readEnv(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value === "" ? undefined : value;
}

/** Validates and returns the Seerr API configuration, or throws when missing. */
export function seerrConfiguration(): SeerrConfig {
  const url = readEnv("SEERR_API_URL");
  const key = readEnv("SEERR_API_KEY");
  if (!url || !key) throw new Error("Seerr configuration is missing.");
  const parsed = new URL(url);
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  )
    throw new Error("Invalid Seerr base URL.");
  return {
    base: `${parsed.href.replace(/\/$/, "")}/api/v1`,
    headers: { "X-Api-Key": key },
    timeout: 30000,
    maxRedirects: 0,
  };
}

/** Validates and returns the Sonarr API configuration, or throws when missing. */
export function sonarrConfiguration(): SonarrConfig {
  const url = readEnv("SONARR_API_URL");
  const key = readEnv("SONARR_API_KEY");
  if (!url || !key) throw new Error("Sonarr configuration is missing.");
  const parsed = new URL(url);
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  )
    throw new Error("Invalid Sonarr base URL.");
  return {
    base: `${parsed.href.replace(/\/$/, "")}/api/v3`,
    headers: { "X-Api-Key": key },
    timeout: 30000,
    maxRedirects: 0,
  };
}

/** The shared webhook secret; undefined when webhooks are not configured. */
export function webhookSecret(): string | undefined {
  return readEnv("SEERR_WEBHOOK_SECRET");
}

/** Comma-separated list of allowed CORS origins. */
export function corsOrigins(): string[] {
  const value = readEnv("CORS_ORIGINS");
  if (!value) return [];
  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

/** Rate-limit window settings (per client IP). */
export function rateLimit(): { max: number; timeWindow: string } {
  const max = Number(readEnv("RATE_LIMIT_MAX") ?? "120");
  const window = readEnv("RATE_LIMIT_WINDOW") ?? "1 minute";
  if (!Number.isFinite(max) || max <= 0)
    throw new Error("Invalid RATE_LIMIT_MAX.");
  return { max: Math.floor(max), timeWindow: window };
}

/** The port the API listens on. */
export function port(): number {
  const value = Number(readEnv("PORT") ?? "3000");
  if (!Number.isSafeInteger(value) || value <= 0 || value > 65535)
    throw new Error("Invalid PORT.");
  return value;
}

/**
 * The TMDB access token, read lazily so tests can swap process.env between
 * cases. The token never reaches the browser: TMDB calls are proxied through
 * the API's /tmdb/* routes.
 */
export function tmdbAccessToken(): string {
  const token = readEnv("TMDB_ACCESS_TOKEN");
  if (!token) throw new Error("TMDB access token is not configured.");
  return token;
}
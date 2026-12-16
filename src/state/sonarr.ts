/**
 * Sonarr-backed per-season download availability.
 *
 * Sonarr episode files — not Seerr's show-level status — are the source of
 * truth for which TV seasons are actually downloaded, because library items
 * are per-season and Seerr tracks a show only once.
 */

/** One series' downloaded seasons: `seasons` lists the season numbers that have files. */
export type SonarrSeasonAvailability = { tmdbId: number; seasons: number[] };

/** The `/sonarr/availability` envelope: items plus the fetch error, if any. */
export type SonarrAvailabilityResult = {
  items: SonarrSeasonAvailability[];
  error: string | null;
};
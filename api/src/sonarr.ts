import axios from "axios";
import { sonarrConfiguration } from "./config.js";

/** One season entry from Sonarr's /series payload. */
interface SonarrSeason {
  seasonNumber: number;
  monitored?: boolean;
  statistics?: { episodeFileCount?: number };
}

/** The fields of a Sonarr series this module reads. */
interface SonarrSeries {
  id: number;
  tmdbId?: number;
  seasons?: SonarrSeason[];
}

/** One episode from Sonarr's /episode payload. */
interface SonarrEpisode {
  id: number;
  seasonNumber: number;
  episodeFileId?: number | null;
}

/**
 * Per-season download availability for one series: the season numbers whose
 * episodes have files on disk in Sonarr.
 */
export interface SonarrSeasonAvailability {
  tmdbId: number;
  seasons: number[];
}

function validId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function validSeasonNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/**
 * Fetches the Sonarr series list and maps each series' TMDB ID to the season
 * numbers that have episode files on disk. Sonarr's /series payload already
 * carries per-season `statistics.episodeFileCount`, so this is one request.
 * Series without a TMDB ID are skipped; duplicate TMDB IDs merge their seasons.
 */
export async function fetchSonarrSeasonAvailability(): Promise<
  SonarrSeasonAvailability[]
> {
  const { base, ...config } = sonarrConfiguration();
  const { data } = await axios.get<SonarrSeries[]>(`${base}/series`, config);
  if (!Array.isArray(data)) throw new Error("Malformed Sonarr series list.");
  const seasonsByTmdbId = new Map<number, Set<number>>();
  for (const series of data) {
    if (!series || !validId(series.tmdbId)) continue;
    const seasons = seasonsByTmdbId.get(series.tmdbId) ?? new Set<number>();
    for (const season of series.seasons ?? []) {
      if (!season || !validSeasonNumber(season.seasonNumber)) continue;
      if (validId(season.statistics?.episodeFileCount))
        seasons.add(season.seasonNumber);
    }
    seasonsByTmdbId.set(series.tmdbId, seasons);
  }
  return [...seasonsByTmdbId.entries()]
    .map(([tmdbId, seasons]) => ({
      tmdbId,
      seasons: [...seasons].sort((a, b) => a - b),
    }))
    .sort((a, b) => a.tmdbId - b.tmdbId);
}

/**
 * Resolves a TMDB ID to a Sonarr series ID. Sonarr has no TMDB-ID lookup
 * parameter, so this fetches the series list and filters client-side. Returns
 * null when the series is not present in Sonarr.
 */
export async function findSeriesIdByTmdbId(
  tmdbId: number,
): Promise<number | null> {
  if (!validId(tmdbId)) throw new Error("Invalid TMDB ID.");
  const { base, ...config } = sonarrConfiguration();
  const { data } = await axios.get<SonarrSeries[]>(`${base}/series`, config);
  if (!Array.isArray(data)) throw new Error("Malformed Sonarr series list.");
  const series = data.find((entry) => entry && entry.tmdbId === tmdbId);
  return series && validId(series.id) ? series.id : null;
}

/** Lists the episodes belonging to the given seasons of one series. */
async function listSeasonEpisodes(
  seriesId: number,
  seasons: number[],
): Promise<SonarrEpisode[]> {
  const { base, ...config } = sonarrConfiguration();
  const { data } = await axios.get<SonarrEpisode[]>(`${base}/episode`, {
    ...config,
    params: { seriesId },
  });
  if (!Array.isArray(data)) throw new Error("Malformed Sonarr episode list.");
  const wanted = new Set(seasons);
  return data.filter(
    (episode) => episode && wanted.has(episode.seasonNumber),
  );
}

/** Deletes one episode file from Sonarr by its file ID. */
async function deleteEpisodeFile(fileId: number): Promise<void> {
  const { base, ...config } = sonarrConfiguration();
  await axios.delete(`${base}/episodefile/${fileId}`, config);
}

/**
 * Unmonitors episodes in Sonarr so it will not re-grab them. This is the bulk
 * monitor endpoint (one PUT for every episode ID); an empty ID list is a safe
 * no-op that Sonarr accepts.
 */
async function unmonitorEpisodes(episodeIds: number[]): Promise<void> {
  const { base, ...config } = sonarrConfiguration();
  await axios.put(
    `${base}/episode/monitor`,
    { episodeIds, monitored: false },
    config,
  );
}

/**
 * Clears the season-level monitor flag for the given seasons of one series.
 * Sonarr keeps a per-season `monitored` flag that is independent of episode
 * monitoring: the bulk episode monitor endpoint flips episodes only, so the
 * season would still show as monitored on the series page. Only a full series
 * update — the same request the Sonarr UI sends when toggling a season —
 * clears the season flag. Seasons that are already unmonitored are left alone,
 * and the update is skipped entirely when there is nothing to change.
 */
async function unmonitorSeasonFlags(
  seriesId: number,
  seasons: number[],
): Promise<void> {
  const { base, ...config } = sonarrConfiguration();
  const { data } = await axios.get<SonarrSeries>(
    `${base}/series/${seriesId}`,
    config,
  );
  if (!Array.isArray(data.seasons)) return;
  const wanted = new Set(seasons);
  let changed = false;
  for (const season of data.seasons) {
    if (
      season &&
      validSeasonNumber(season.seasonNumber) &&
      wanted.has(season.seasonNumber) &&
      season.monitored !== false
    ) {
      season.monitored = false;
      changed = true;
    }
  }
  if (changed) await axios.put(`${base}/series/${seriesId}`, data, config);
}

/**
 * Deletes every episode file belonging to the given seasons of one series and
 * unmonitors those seasons so Sonarr will not re-download them.
 *
 * Order matters: episodes are unmonitored and their seasons flagged
 * unmonitored FIRST, then the files are deleted, so Sonarr never sees a
 * monitored episode without a file (which would make it re-grab the season).
 *
 * Returns the number of episode files deleted (0 when the series is not in
 * Sonarr or the requested seasons have no files).
 */
export async function deleteSeasonFiles(
  tmdbId: number,
  seasons: number[],
): Promise<number> {
  if (!validId(tmdbId)) throw new Error("Invalid TMDB ID.");
  if (
    !Array.isArray(seasons) ||
    seasons.length === 0 ||
    seasons.some((season) => !validSeasonNumber(season))
  )
    throw new Error("Invalid season list.");
  const seriesId = await findSeriesIdByTmdbId(tmdbId);
  if (seriesId === null) return 0;
  const episodes = await listSeasonEpisodes(seriesId, seasons);
  const episodeIds = episodes
    .map((episode) => episode.id)
    .filter((id): id is number => validId(id));
  if (episodeIds.length) await unmonitorEpisodes(episodeIds);
  await unmonitorSeasonFlags(seriesId, seasons);
  let deleted = 0;
  for (const episode of episodes) {
    if (validId(episode.episodeFileId)) {
      await deleteEpisodeFile(episode.episodeFileId);
      deleted += 1;
    }
  }
  return deleted;
}
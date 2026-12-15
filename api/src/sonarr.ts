import axios from "axios";
import { sonarrConfiguration } from "./config.js";

interface SonarrSeries {
  id: number;
  title: string;
  tvdbId: number;
}

interface SonarrEpisodeFile {
  id: number;
  seasonNumber: number;
  path: string;
}

/**
 * Resolves a TVDB ID to a Sonarr series ID.
 * Returns null when the series is not present in Sonarr.
 */
export async function findSeriesByTvdbId(tvdbId: number): Promise<number | null> {
  if (!Number.isSafeInteger(tvdbId) || tvdbId <= 0)
    throw new Error("Invalid TVDB ID.");
  const { base, ...config } = sonarrConfiguration();
  const { data } = await axios.get<SonarrSeries[]>(`${base}/series/lookup`, {
    ...config,
    params: { term: `tvdb:${tvdbId}` },
  });
  if (!Array.isArray(data)) throw new Error("Malformed Sonarr lookup.");
  const series = data.find((entry) => entry && entry.tvdbId === tvdbId);
  return series && Number.isSafeInteger(series.id) ? series.id : null;
}

/**
 * Lists the episode files for one season of a series.
 * Returns an empty array when the series or season is unknown.
 */
export async function listSeasonEpisodeFiles(
  seriesId: number,
  seasonNumber: number,
): Promise<SonarrEpisodeFile[]> {
  if (!Number.isSafeInteger(seriesId) || seriesId <= 0)
    throw new Error("Invalid Sonarr series ID.");
  if (!Number.isSafeInteger(seasonNumber) || seasonNumber < 0)
    throw new Error("Invalid season number.");
  const { base, ...config } = sonarrConfiguration();
  const { data } = await axios.get<SonarrEpisodeFile[]>(`${base}/episodefile`, {
    ...config,
    params: { seriesId },
  });
  if (!Array.isArray(data)) throw new Error("Malformed Sonarr episode files.");
  return data.filter(
    (file) => file && file.seasonNumber === seasonNumber,
  );
}

/** Deletes one episode file from Sonarr by its file ID. */
export async function deleteEpisodeFile(fileId: number): Promise<void> {
  if (!Number.isSafeInteger(fileId) || fileId <= 0)
    throw new Error("Invalid episode file ID.");
  const { base, ...config } = sonarrConfiguration();
  await axios.delete(`${base}/episodefile/${fileId}`, config);
}

/**
 * Deletes every episode file belonging to one season of a series.
 * Resolves the series by TVDB ID first; returns the number of files deleted
 * (0 when the series or season is not present in Sonarr).
 */
export async function deleteSeason(
  tvdbId: number,
  seasonNumber: number,
): Promise<number> {
  const seriesId = await findSeriesByTvdbId(tvdbId);
  if (seriesId === null) return 0;
  const files = await listSeasonEpisodeFiles(seriesId, seasonNumber);
  for (const file of files) await deleteEpisodeFile(file.id);
  return files.length;
}
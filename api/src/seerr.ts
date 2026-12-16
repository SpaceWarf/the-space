import axios from "axios";
import { seerrConfiguration } from "./config.js";

export interface MediaIdentity {
  mediaType: "movie" | "tv";
  tmdbId: number;
}

export interface SeerrMedia {
  mediaType: "movie" | "tv";
  tmdbId: number;
  jellyfinMediaId?: string;
  jellyfinMediaId4k?: string;
  mediaAddedAt?: string;
  id: number;
  status: string;
  requests: { id: number; status: string }[];
  seasons: { seasonNumber: number; status: string }[];
  downloads: {
    status: string;
    size: number;
    sizeLeft: number;
    seasonNumber: number | null;
    episodeNumber: number | null;
  }[] | null;
}

export interface SeerrDetails {
  title: string;
  year: number;
  media: SeerrMedia | null;
  managed: boolean;
}

const MEDIA_STATUS = [
  null,
  "unknown",
  "pending",
  "processing",
  "partial",
  "available",
  "blocklisted",
  "deleted",
] as const;

const REQUEST_STATUS = [
  null,
  "pending",
  "approved",
  "declined",
  "failed",
  "completed",
] as const;

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Malformed Seerr object.");
  return value as Record<string, unknown>;
}

function integer(value: unknown, minimum = 1): number {
  if (!Number.isSafeInteger(value) || (value as number) < minimum)
    throw new Error("Invalid integer.");
  return value as number;
}

/** Validates a media identity, rejecting forged or unknown shapes. */
export function validateIdentity(data: unknown): MediaIdentity {
  const value = object(data);
  if (
    Object.keys(value).some((key) => !["mediaType", "tmdbId"].includes(key)) ||
    !["movie", "tv"].includes(value.mediaType as string)
  )
    throw new Error("Invalid media identity.");
  return { mediaType: value.mediaType as "movie" | "tv", tmdbId: integer(value.tmdbId) };
}

function status(value: unknown, statuses: readonly (string | null)[]): string {
  const result = statuses[integer(value)];
  if (!result) throw new Error("Invalid Seerr status.");
  return result;
}

function array(value: unknown): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("Malformed Seerr array.");
  return value;
}

function bytes(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    throw new Error("Invalid download size.");
  return value;
}

/** Normalizes a raw Seerr media record, dropping internal fields. */
export function normalizeMedia(raw: unknown): SeerrMedia {
  const value = object(raw);
  const identity = validateIdentity({
    mediaType: value.mediaType,
    tmdbId: value.tmdbId,
  });
  const playback: Record<string, string> = {};
  for (const key of ["jellyfinMediaId", "jellyfinMediaId4k"]) {
    if (value[key] == null || value[key] === "") continue;
    if (
      typeof value[key] !== "string" ||
      !/^(?:[a-f\d]{32}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(
        value[key] as string,
      )
    )
      throw new Error("Invalid Jellyfin playback ID.");
    playback[key] = value[key] as string;
  }
  if (value.mediaAddedAt != null) {
    if (
      typeof value.mediaAddedAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T/.test(value.mediaAddedAt) ||
      !Number.isFinite(Date.parse(value.mediaAddedAt))
    )
      throw new Error("Invalid media added date.");
    playback.mediaAddedAt = value.mediaAddedAt;
  }
  return {
    ...identity,
    ...playback,
    id: integer(value.id),
    status: status(value.status, MEDIA_STATUS),
    requests: array(value.requests).map((rawRequest) => {
      const r = object(rawRequest);
      return { id: integer(r.id), status: status(r.status, REQUEST_STATUS) };
    }),
    seasons: array(value.seasons).map((rawSeason) => {
      const s = object(rawSeason);
      return {
        seasonNumber: integer(s.seasonNumber, 0),
        status: status(s.status, MEDIA_STATUS),
      };
    }),
    downloads:
      value.downloadStatus === undefined
        ? null
        : array(value.downloadStatus).map((rawDownload) => {
            const d = object(rawDownload);
            if (typeof d.status !== "string" || !d.status)
              throw new Error("Invalid download status.");
            const episode = d.episode == null ? null : object(d.episode);
            return {
              status: d.status,
              size: bytes(d.size),
              sizeLeft: bytes(d.sizeLeft),
              seasonNumber: episode ? integer(episode.seasonNumber, 0) : null,
              episodeNumber: episode ? integer(episode.episodeNumber, 0) : null,
            };
          }),
  };
}

/** Fetches the full Seerr media catalog, paginating completely. */
export async function fetchMedia(): Promise<SeerrMedia[]> {
  const { base, ...config } = seerrConfiguration();
  const records: SeerrMedia[] = [];
  const ids = new Set<number>();
  const identities = new Set<string>();
  let total: number | undefined;
  do {
    const response = await axios.get(`${base}/media`, {
      ...config,
      params: { take: 100, skip: records.length, sort: "added" },
    });
    const page = object(response.data);
    const count = integer(object(page.pageInfo).results, 0);
    if (
      !Array.isArray(page.results) ||
      (total !== undefined && total !== count)
    )
      throw new Error("Inconsistent Seerr page.");
    total = count;
    if (!page.results.length && records.length < total)
      throw new Error("Incomplete Seerr catalog.");
    for (const raw of page.results as unknown[]) {
      const record = normalizeMedia(raw);
      const identity = `${record.mediaType}:${record.tmdbId}`;
      if (ids.has(record.id) || identities.has(identity))
        throw new Error("Repeated Seerr page.");
      ids.add(record.id);
      identities.add(identity);
      records.push(record);
    }
    if (records.length > total) throw new Error("Invalid Seerr count.");
  } while (records.length < total);
  return records;
}

/** Fetches a single media record's details from Seerr. */
export async function fetchDetails(identity: MediaIdentity): Promise<SeerrDetails> {
  validateIdentity(identity);
  const { base, ...config } = seerrConfiguration();
  const { data } = await axios.get(
    `${base}/${identity.mediaType}/${identity.tmdbId}`,
    config,
  );
  const detail = object(data);
  if (detail.id !== identity.tmdbId)
    throw new Error("Mismatched Seerr detail.");
  const title = identity.mediaType === "movie" ? detail.title : detail.name;
  if (typeof title !== "string" || !title.trim())
    throw new Error("Invalid Seerr title.");
  const date =
    identity.mediaType === "movie" ? detail.releaseDate : detail.firstAirDate;
  const year =
    typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? Number(date.slice(0, 4))
      : 0;
  const raw = detail.mediaInfo == null ? null : object(detail.mediaInfo);
  const media = raw ? normalizeMedia(raw) : null;
  if (
    media &&
    (media.tmdbId !== identity.tmdbId || media.mediaType !== identity.mediaType)
  )
    throw new Error("Mismatched media identity.");
  return {
    title,
    year,
    media,
    managed:
      !!raw &&
      Number.isSafeInteger(raw.serviceId) &&
      (raw.serviceId as number) >= 0 &&
      Number.isSafeInteger(raw.externalServiceId) &&
      (raw.externalServiceId as number) > 0,
  };
}

/** Submits a request to Seerr. When `seasons` is provided, only those seasons are requested. */
export async function submitRequest(
  identity: MediaIdentity,
  seasons?: number[],
): Promise<void> {
  validateIdentity(identity);
  const { base, ...config } = seerrConfiguration();
  await axios.post(
    `${base}/request`,
    {
      mediaType: identity.mediaType,
      mediaId: identity.tmdbId,
      ...(identity.mediaType === "tv"
        ? { seasons: seasons && seasons.length > 0 ? seasons : "all" }
        : {}),
      is4k: false,
    },
    config,
  );
}

/** Deletes a media record's files from the arr instance via Seerr. */
export async function deleteMediaFiles(id: number): Promise<void> {
  integer(id);
  const { base, ...config } = seerrConfiguration();
  await axios.delete(`${base}/media/${id}/file`, {
    ...config,
    params: { is4k: false },
  });
}

/** The ids of the Seerr jobs kept fresh after a season delete (GET /settings/jobs). */
const SEERR_REFRESH_JOB_IDS = ["sonarr-scan", "availability-sync"];

/**
 * Asks Seerr to run its state-refresh jobs immediately. The API deletes season
 * files directly in Sonarr (Seerr's delete endpoint is all-files-only), which
 * leaves Seerr's view of the show stale until its next scheduled scan: the
 * Sonarr scan re-reads Sonarr's library state, and the availability sync
 * re-checks availability (flipping shows to deleted when nothing remains).
 */
export async function triggerSeerrRefresh(): Promise<void> {
  const { base, ...config } = seerrConfiguration();
  for (const jobId of SEERR_REFRESH_JOB_IDS) {
    await axios.post(`${base}/settings/jobs/${jobId}/run`, {}, config);
  }
}
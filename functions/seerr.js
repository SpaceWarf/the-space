const axios = require("axios");
/** @typedef {{mediaType: 'movie'|'tv', tmdbId: number}} MediaIdentity */
const MEDIA_STATUS = [
  null,
  "unknown",
  "pending",
  "processing",
  "partial",
  "available",
  "blocklisted",
  "deleted",
];
const REQUEST_STATUS = [
  null,
  "pending",
  "approved",
  "declined",
  "failed",
  "completed",
];
/** @param {unknown} value @returns {Record<string, unknown>} */
function object(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Malformed Seerr object.");
  return value;
}
/** @param {unknown} value @param {number} minimum @returns {number} */
function integer(value, minimum = 1) {
  if (!Number.isSafeInteger(value) || value < minimum)
    throw new Error("Invalid integer.");
  return value;
}
/** @param {unknown} data @returns {MediaIdentity} */
function validateIdentity(data) {
  const value = object(data);
  if (
    Object.keys(value).some((key) => !["mediaType", "tmdbId"].includes(key)) ||
    !["movie", "tv"].includes(value.mediaType)
  )
    throw new Error("Invalid media identity.");
  return { mediaType: value.mediaType, tmdbId: integer(value.tmdbId) };
}
/** @returns {{base: string, headers: Record<string,string>, timeout: number, maxRedirects: number}} */
function configuration() {
  if (!process.env.SEERR_API_URL || !process.env.SEERR_API_KEY)
    throw new Error("Seerr configuration is missing.");
  const url = new URL(process.env.SEERR_API_URL);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error("Invalid Seerr base URL.");
  return {
    base: `${url.href.replace(/\/$/, "")}/api/v1`,
    headers: { "X-Api-Key": process.env.SEERR_API_KEY },
    timeout: 30000,
    maxRedirects: 0,
  };
}
/** @param {unknown} value @param {(string|null)[]} statuses @returns {string} */
function status(value, statuses) {
  const result = statuses[integer(value)];
  if (!result) throw new Error("Invalid Seerr status.");
  return result;
}
/** @param {unknown} value @returns {unknown[]} */
function array(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("Malformed Seerr array.");
  return value;
}
/** @param {unknown} value @returns {number} */
function bytes(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    throw new Error("Invalid download size.");
  return value;
}
/** @param {unknown} raw @returns {object} */
function normalizeMedia(raw) {
  const value = object(raw);
  const identity = validateIdentity({
    mediaType: value.mediaType,
    tmdbId: value.tmdbId,
  });
  /** @type {Record<string, string>} */
  const playback = {};
  for (const key of ["jellyfinMediaId", "jellyfinMediaId4k"]) {
    if (value[key] == null || value[key] === "") continue;
    if (
      typeof value[key] !== "string" ||
      !/^(?:[a-f\d]{32}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(
        value[key],
      )
    )
      throw new Error("Invalid Jellyfin playback ID.");
    playback[key] = value[key];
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
/** @returns {Promise<object[]>} */
async function fetchMedia() {
  const { base, ...config } = configuration();
  const records = [];
  const ids = new Set();
  const identities = new Set();
  let total;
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
    for (const raw of page.results) {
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
/** @param {MediaIdentity} identity @returns {Promise<{title: string, year: number, media: object|null, managed: boolean}>} */
async function fetchDetails(identity) {
  validateIdentity(identity);
  const { base, ...config } = configuration();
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
      raw.serviceId >= 0 &&
      Number.isSafeInteger(raw.externalServiceId) &&
      raw.externalServiceId > 0,
  };
}
/** @param {MediaIdentity} identity @returns {Promise<void>} */
async function submitRequest(identity) {
  validateIdentity(identity);
  const { base, ...config } = configuration();
  await axios.post(
    `${base}/request`,
    {
      mediaType: identity.mediaType,
      mediaId: identity.tmdbId,
      ...(identity.mediaType === "tv" ? { seasons: "all" } : {}),
      is4k: false,
    },
    config,
  );
}
/** @param {number} id @returns {Promise<void>} */
async function deleteMediaFiles(id) {
  integer(id);
  const { base, ...config } = configuration();
  await axios.delete(`${base}/media/${id}/file`, {
    ...config,
    params: { is4k: false },
  });
}
module.exports = {
  validateIdentity,
  normalizeMedia,
  fetchMedia,
  fetchDetails,
  submitRequest,
  deleteMediaFiles,
};

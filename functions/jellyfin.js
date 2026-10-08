const axios = require("axios");

/** @typedef {import('../src/state/jellyfin').JellyfinLibraryItem} JellyfinLibraryItem */
/** @typedef {{Id?: string, Name?: string, Type?: string, LocationType?: string, ProviderIds?: Record<string, string | null> | null, ProductionYear?: number | null, DateCreated?: string | null, SeriesId?: string | null, SeriesName?: string | null, ParentIndexNumber?: number | null}} JellyfinDto */

/** @param {unknown} value @returns {number | undefined} */
function providerNumber(value) {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

/** @param {JellyfinDto[]} rawItems @returns {JellyfinLibraryItem[]} */
function normalizeLibrary(rawItems) {
  if (!Array.isArray(rawItems)) throw new Error("Invalid Jellyfin items.");
  const kinds = { Movie: "movie", Series: "series", Episode: "episode" };
  const items = rawItems.flatMap((raw, index) => {
    if (raw?.Type === "BoxSet") return [];
    const field = !raw || typeof raw.Id !== "string" || !raw.Id ? "Id"
      : typeof raw.Name !== "string" || !raw.Name ? "Name"
      : !Object.hasOwn(kinds, raw.Type) ? "Type" : null;
    if (field) throw new Error(`Invalid Jellyfin item at index ${index}: ${field}.`);
    const providers = raw.ProviderIds ?? {};
    /** @type {JellyfinLibraryItem} */
    const item = {
      id: raw.Id, kind: kinds[raw.Type], title: raw.Name,
      playable: raw.Type !== "Series" && ["FileSystem", "Remote"].includes(raw.LocationType),
    };
    const optional = {
      year: Number.isInteger(raw.ProductionYear) ? raw.ProductionYear : undefined,
      addedAt: typeof raw.DateCreated === "string" ? raw.DateCreated : undefined,
      tmdbId: providerNumber(providers.Tmdb), tvdbId: providerNumber(providers.Tvdb),
      imdbId: typeof providers.Imdb === "string" && /^tt\d+$/.test(providers.Imdb) ? providers.Imdb : undefined,
      seriesId: typeof raw.SeriesId === "string" ? raw.SeriesId : undefined,
      seriesTitle: typeof raw.SeriesName === "string" ? raw.SeriesName : undefined,
      seasonNumber: Number.isInteger(raw.ParentIndexNumber) && raw.ParentIndexNumber >= 0 ? raw.ParentIndexNumber : undefined,
    };
    for (const [key, value] of Object.entries(optional)) if (value !== undefined) item[key] = value;
    return [item];
  });
  const availableSeries = new Set(items.filter(item => item.kind === "episode" && item.playable).map(item => item.seriesId));
  for (const item of items) if (item.kind === "series") item.playable = availableSeries.has(item.id);
  return items;
}

/** @param {unknown} value @returns {number} */
function validateRecentLimit(value) {
  if (!Number.isInteger(value) || value < 1 || value > 50) throw new Error("Limit must be an integer from 1 to 50.");
  return value;
}

/** @param {Record<string, string | number>} params @returns {Promise<{Items: JellyfinDto[], TotalRecordCount: number}>} */
async function requestItems(params) {
  let base;
  try { base = new URL(process.env.JELLYFIN_API_URL); } catch { throw new Error("Jellyfin API URL is missing or invalid."); }
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password || base.search || base.hash) throw new Error("Invalid Jellyfin API URL.");
  const token = process.env.JELLYFIN_API_KEY;
  if (!token || /["\r\n]/.test(token)) throw new Error("Invalid Jellyfin API key configuration.");
  base.pathname = `${base.pathname.replace(/\/$/, "")}/Items`;
  const query = { recursive: "true", fields: "ProviderIds,DateCreated", excludeLocationTypes: "Virtual,Offline", enableUserData: "false", enableTotalRecordCount: "true", ...params };
  for (const [key, value] of Object.entries(query)) base.searchParams.set(key, String(value));
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await axios.get(base.toString(), { headers: { Authorization: `MediaBrowser Token="${token}"` }, timeout: 30000, maxRedirects: 0 });
      if (!response.data || !Array.isArray(response.data.Items) || !Number.isInteger(response.data.TotalRecordCount) || response.data.TotalRecordCount < 0) throw new Error("Invalid Jellyfin response.");
      return response.data;
    } catch (error) {
      if (!axios.isAxiosError(error)) {
        if (error instanceof Error && error.message === "Invalid Jellyfin response.") throw error;
        throw new Error("Jellyfin request failed.");
      }
      if (attempt >= 3 || (error.response && error.response.status < 500)) {
        const status = error.response?.status;
        const code = ["ENOTFOUND", "ECONNREFUSED", "ECONNABORTED", "ETIMEDOUT", "CERT_HAS_EXPIRED", "UNABLE_TO_VERIFY_LEAF_SIGNATURE"].includes(error.code) ? error.code : "NETWORK_ERROR";
        throw new Error(Number.isInteger(status) ? `Jellyfin HTTP ${status}.` : `Jellyfin network failure: ${code}.`);
      }
      await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** attempt));
    }
  }
}

/** @returns {Promise<JellyfinLibraryItem[]>} */
async function fetchLibrary() {
  /** @type {JellyfinDto[]} */
  const rawItems = [];
  let total;
  do {
    const page = await requestItems({ includeItemTypes: "Movie,Series,Episode", sortBy: "SortName", startIndex: rawItems.length, limit: 500 });
    total = page.TotalRecordCount;
    if (!page.Items.length && rawItems.length < total) throw new Error("Incomplete Jellyfin catalog.");
    rawItems.push(...page.Items);
  } while (rawItems.length < total);
  return normalizeLibrary([...new Map(rawItems.map(item => [item.Id, item])).values()]);
}

/** @param {number} limit @returns {Promise<JellyfinLibraryItem[]>} */
async function fetchRecentlyAdded(limit) {
  validateRecentLimit(limit);
  const parentId = process.env.JELLYFIN_MOVIES_LIBRARY_ID?.trim();
  if (parentId && !/^(?:[a-f\d]{32}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(parentId)) throw new Error("Invalid Jellyfin library ID.");
  const page = await requestItems({ includeItemTypes: "Movie", sortBy: "DateCreated", sortOrder: "Descending", limit, ...(parentId ? { parentId } : {}) });
  return normalizeLibrary(page.Items).filter(item => item.kind === "movie" && item.playable);
}

/** @param {unknown} error @returns {string} */
function failureDiagnostic(error) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    return Number.isInteger(status) ? `HTTP ${status}` : "Network request failed";
  }
  const message = error instanceof Error ? error.message : "";
  const fixed = ["Jellyfin API URL is missing or invalid.", "Invalid Jellyfin API URL.", "Invalid Jellyfin API key configuration.", "Invalid Jellyfin response.", "Invalid Jellyfin item.", "Invalid Jellyfin items.", "Incomplete Jellyfin catalog.", "Invalid Jellyfin library ID."];
  return fixed.includes(message) || /^Invalid Jellyfin item at index \d+: (Id|Name|Type)\.$/.test(message) || /^Jellyfin HTTP \d{3}\.$/.test(message) || /^Jellyfin network failure: (ENOTFOUND|ECONNREFUSED|ECONNABORTED|ETIMEDOUT|CERT_HAS_EXPIRED|UNABLE_TO_VERIFY_LEAF_SIGNATURE|NETWORK_ERROR)\.$/.test(message) ? message : "Upstream request failed";
}

module.exports = { normalizeLibrary, validateRecentLimit, fetchLibrary, fetchRecentlyAdded, failureDiagnostic };

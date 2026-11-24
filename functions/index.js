const {
  onCall,
  onRequest,
  HttpsError,
} = require("firebase-functions/v2/https");
const axios = require("axios");
const admin = require("firebase-admin");
const seerr = require("./seerr");
const mediaRequests = require("./mediaRequests");
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();
/** @param {object} request @param {string[]} keys @returns {void} */
function validateRequest(request, keys) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const data = request.data;
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    Object.keys(data).some((key) => !keys.includes(key))
  )
    throw new HttpsError("invalid-argument", "Invalid request.");
}
exports.getMediaDataV2 = onCall(
  { secrets: ["SEERR_API_KEY"] },
  async (request) => {
    validateRequest(request, []);
    const catalog = await seerr
      .fetchMedia()
      .then((items) => ({ items, error: null }))
      .catch(() => ({
        items: [],
        error: "Seerr is unavailable. Media data may be stale.",
      }));
    return { seerr: catalog };
  },
);
exports.requestMedia = onCall(
  { secrets: ["SEERR_API_KEY"] },
  async (request) => {
    validateRequest(request, ["mediaType", "tmdbId"]);
    let identity;
    try {
      identity = seerr.validateIdentity(request.data);
    } catch {
      throw new HttpsError("invalid-argument", "Invalid media identity.");
    }
    try {
      return await mediaRequests.requestMedia(db, request.auth.uid, identity);
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      throw new HttpsError(
        "unavailable",
        "Seerr is unavailable. Refresh before retrying.",
      );
    }
  },
);
exports.deleteSeerrMedia = onCall(
  { secrets: ["SEERR_API_KEY"] },
  async (request) => {
    validateRequest(request, [
      "mediaType",
      "tmdbId",
      "purpose",
      "libraryItemId",
      "removeLibraryItem",
    ]);
    try {
      seerr.validateIdentity({
        mediaType: request.data.mediaType,
        tmdbId: request.data.tmdbId,
      });
    } catch {
      throw new HttpsError("invalid-argument", "Invalid media identity.");
    }
    try {
      return await mediaRequests.deleteMedia(
        db,
        request.auth.uid,
        request.data,
      );
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      throw new HttpsError(
        "unavailable",
        "Unable to delete downloaded media. Refresh before retrying.",
      );
    }
  },
);
const logger = require("firebase-functions/logger");
/** @param {unknown} body @returns {{bodyType: string, body: string, bodyTruncated: boolean}} */
function webhookBodyDiagnostic(body) {
  const bodyType = Buffer.isBuffer(body) ? "buffer" : typeof body;
  let value = Buffer.isBuffer(body) ? body.toString("utf8") : body;
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { /* Preserve malformed payloads for diagnosis. */ }
  }
  const text = (typeof value === "string" ? value : JSON.stringify(value, (key, entry) =>
    /secret|token|password|authorization|api[_-]?key/i.test(key) ? "[REDACTED]" : entry
  ) || "")
    .replace(/("[^"\n]*(?:secret|token|password|authorization|api[_-]?key)[^"\n]*"\s*:\s*)"[^"\n]*"/gi, '$1"[REDACTED]"')
    .replace(/Bearer\s+[^\s"\\]+/gi, "Bearer [REDACTED]");
  return { bodyType, body: text.slice(0, 4096), bodyTruncated: text.length > 4096 };
}
exports.seerrAvailabilityWebhook = onRequest(
  { secrets: ["SEERR_API_KEY"] },
  async (request, response) => {
    logger.info("Availability webhook received");
    if (request.method !== "POST") {
      logger.warn("Availability webhook rejected", { reason: "method_not_allowed" });
      response.status(405).json({ error: "POST required." });
      return;
    }
    let identity;
    try {
      identity = mediaRequests.parseAvailabilityEvent(request.body);
    } catch {
      logger.warn("Availability webhook rejected", {
        reason: "invalid_payload",
        contentType: request.get("Content-Type") || null,
        ...webhookBodyDiagnostic(request.body),
      });
      response.status(400).json({ error: "Invalid event." });
      return;
    }
    try {
      if (identity) {
        logger.info("Availability webhook accepted", identity);
        await mediaRequests.completeAvailability(db, identity);
        logger.info("Availability webhook completed", identity);
      } else {
        logger.info("Availability webhook ignored", {
          reason: "unsupported_event_or_item_type",
          contentType: request.get("Content-Type") || null,
          ...webhookBodyDiagnostic(request.body),
        });
      }
      response.status(200).json({
        message: identity ? "Availability processed." : "Event acknowledged.",
      });
    } catch {
      logger.error("Availability webhook processing failed", identity);
      response
        .status(503)
        .json({ error: "Availability processing failed. Retry later." });
    }
  },
);
exports.getLetterboxdRss = onCall(async (request) => {
  validateRequest(request, ["username"]);
  const username =
    typeof request.data.username === "string"
      ? request.data.username.trim()
      : "";
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(username))
    throw new HttpsError("invalid-argument", "Invalid Letterboxd username.");
  let url = new URL(
    `https://letterboxd.com/${encodeURIComponent(username)}/rss/`,
  );
  try {
    for (let redirects = 0; redirects <= 3; redirects++) {
      const result = await axios.get(url.href, {
        timeout: 30000,
        maxRedirects: 0,
        responseType: "text",
        maxContentLength: 2 * 1024 * 1024,
        validateStatus: (code) => code >= 200 && code < 400,
      });
      if (result.status >= 300 && result.status < 400) {
        if (!result.headers.location || redirects === 3)
          throw new Error("Invalid redirect.");
        url = new URL(result.headers.location, url);
        if (
          url.protocol !== "https:" ||
          url.hostname !== "letterboxd.com" ||
          url.port ||
          url.username ||
          url.password ||
          url.search ||
          url.hash ||
          url.pathname !== `/${username}/rss/`
        )
          throw new Error("Untrusted redirect.");
        continue;
      }
      if (typeof result.data !== "string") throw new Error("Invalid feed.");
      return result.data;
    }
  } catch {
    throw new HttpsError("unavailable", "Letterboxd feed is unavailable.");
  }
  throw new HttpsError("unavailable", "Letterboxd feed is unavailable.");
});

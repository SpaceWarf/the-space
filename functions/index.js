const functions = require("firebase-functions");
const { onCall } = require("firebase-functions/v2/https");
const axios = require("axios");
const cors = require("cors")({ origin: true });
const admin = require("firebase-admin");
const { fetchLibrary, fetchRecentlyAdded, validateRecentLimit, failureDiagnostic } = require("./jellyfin");

// Initialize Firebase Admin if not already initialized
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

/** @param {unknown} data @param {object} context @param {string[]} keys @returns {void} */
function validateJellyfinRequest(data, context, keys) {
  if (!context.auth) throw new functions.https.HttpsError("unauthenticated", "Sign in first.");
  if (!data || typeof data !== "object" || Array.isArray(data) || Object.keys(data).some(key => !keys.includes(key))) {
    throw new functions.https.HttpsError("invalid-argument", "Invalid request.");
  }
}

exports.getJellyfinRecentlyAdded = onCall({ secrets: ["JELLYFIN_API_KEY"] }, async (request) => {
  const data = request.data;
  validateJellyfinRequest(data, request, ["limit"]);
  try { validateRecentLimit(data.limit); } catch {
    throw new functions.https.HttpsError("invalid-argument", "Limit must be an integer from 1 to 50.");
  }
  try { return await fetchRecentlyAdded(data.limit); } catch (error) {
    console.warn("getJellyfinRecentlyAdded failed:", failureDiagnostic(error));
    throw new functions.https.HttpsError("unavailable", "Jellyfin is unavailable.");
  }
});

exports.getMediaDataV2 = onCall({ secrets: ["JELLYFIN_API_KEY"] }, async (request) => {
  const data = request.data;
  const keys = ["radarrUrl", "sonarrUrl", "radarrQueueUrl", "sonarrQueueUrl"];
  validateJellyfinRequest(data, request, keys);
  for (const key of keys) {
    try {
      if (typeof data[key] !== "string") throw new Error();
      const url = new URL(data[key]);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error();
    } catch { throw new functions.https.HttpsError("invalid-argument", "Invalid downloader URL."); }
  }
  const [jellyfin, ...results] = await Promise.all([
    fetchLibrary().then(items => ({ items, error: null })).catch(error => {
      console.warn("getMediaDataV2 jellyfin failed:", failureDiagnostic(error));
      return { items: [], error: "Jellyfin is unavailable." };
    }),
    ...keys.map(key => axiosWithRetry(() => axios.get(data[key], { timeout: AXIOS_TIMEOUT })).then(response => response.data).catch(error => {
      console.warn(`getMediaDataV2 ${key} failed:`, failureDiagnostic(error));
      return key.includes("Queue") ? { records: [] } : [];
    })),
  ]);
  return { jellyfin, radarr: results[0], sonarr: results[1], radarrQueue: results[2].records || [], sonarrQueue: results[3].records || [] };
});

/**
 * Configuration for axios requests
 */
const AXIOS_TIMEOUT = 30000; // 30 seconds
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 second

/**
 * Helper function to make axios requests with retry logic
 * @param {Function} requestFn - The axios request function to execute
 * @param {number} retries - Number of retries remaining
 * @param {number} delay - Current delay before retry in milliseconds
 * @returns {Promise} - The axios response
 */
async function axiosWithRetry(
  requestFn,
  retries = MAX_RETRIES,
  delay = INITIAL_RETRY_DELAY
) {
  try {
    return await requestFn();
  } catch (error) {
    // If no retries left or error is not retryable, throw the error
    if (retries === 0 || (error.response && error.response.status < 500)) {
      throw error;
    }

    // Log retry attempt
    console.log(
      `Request failed, retrying in ${delay}ms... (${retries} retries left)`
    );

    // Wait before retrying
    await new Promise((resolve) => setTimeout(resolve, delay));

    // Retry with exponential backoff
    return axiosWithRetry(requestFn, retries - 1, delay * 2);
  }
}

exports.serverSideGet = functions.https.onRequest(async (request, response) => {
  cors(request, response, async () => {
    try {
      const res = await axiosWithRetry(() =>
        axios.get(request.body.data.url, {
          timeout: AXIOS_TIMEOUT,
        })
      );
      response.status(200).json({ data: res.data });
    } catch (error) {
      console.log(error);
      response.status(500).json({ error: error.message });
    }
  });
});

exports.serverSidePost = functions.https.onRequest(
  async (request, response) => {
    cors(request, response, async () => {
      try {
        const res = await axiosWithRetry(() =>
          axios.post(request.body.data.url, request.body.data.body, {
            timeout: AXIOS_TIMEOUT,
          })
        );
        response.status(200).json({ data: res.data });
      } catch (error) {
        console.log(error);
        response.status(500).json({ error: error.message });
      }
    });
  }
);

exports.serverSideDelete = functions.https.onRequest(
  async (request, response) => {
    cors(request, response, async () => {
      try {
        const res = await axiosWithRetry(() =>
          axios.delete(request.body.data.url, {
            timeout: AXIOS_TIMEOUT,
          })
        );
        response.status(200).json({ data: res.data });
      } catch (error) {
        console.log(error);
        response.status(500).json({ error: error.message });
      }
    });
  }
);

/**
 * Queries all three media services (Plex, Radarr, Sonarr) in parallel
 * and returns their data in a single response
 */
exports.getMediaData = functions.https.onRequest(async (request, response) => {
  cors(request, response, async () => {
    try {
      const {
        plexUrl,
        radarrUrl,
        sonarrUrl,
        radarrQueueUrl,
        sonarrQueueUrl,
      } = request.body.data;

      if (!plexUrl || !radarrUrl || !sonarrUrl) {
        throw new Error("plexUrl, radarrUrl, and sonarrUrl are required");
      }

      if (!radarrQueueUrl || !sonarrQueueUrl) {
        throw new Error("radarrQueueUrl and sonarrQueueUrl are required");
      }

      // Query all services in parallel
      const [
        plexResponse,
        radarrResponse,
        sonarrResponse,
        radarrQueueResponse,
        sonarrQueueResponse,
      ] = await Promise.all([
        axiosWithRetry(() =>
          axios.get(plexUrl, {
            timeout: AXIOS_TIMEOUT,
          })
        ).catch((err) => {
          console.log("Plex query error:", err.message);
          // Return empty MediaContainer structure on error
          return { data: { MediaContainer: { Metadata: [] } } };
        }),
        axiosWithRetry(() =>
          axios.get(radarrUrl, {
            timeout: AXIOS_TIMEOUT,
          })
        ).catch((err) => {
          console.log("Radarr query error:", err.message);
          // Return empty array on error
          return { data: [] };
        }),
        axiosWithRetry(() =>
          axios.get(sonarrUrl, {
            timeout: AXIOS_TIMEOUT,
          })
        ).catch((err) => {
          console.log("Sonarr query error:", err.message);
          // Return empty array on error
          return { data: [] };
        }),
        axiosWithRetry(() =>
          axios.get(radarrQueueUrl, {
            timeout: AXIOS_TIMEOUT,
          })
        ).catch((err) => {
          console.log("Radarr queue query error:", err.message);
          // Return empty paged structure on error
          return { data: { records: [] } };
        }),
        axiosWithRetry(() =>
          axios.get(sonarrQueueUrl, {
            timeout: AXIOS_TIMEOUT,
          })
        ).catch((err) => {
          console.log("Sonarr queue query error:", err.message);
          // Return empty paged structure on error
          return { data: { records: [] } };
        }),
      ]);

      response.status(200).json({
        data: {
          plex: plexResponse.data,
          radarr: radarrResponse.data,
          sonarr: sonarrResponse.data,
          // The queue endpoint returns a paged object; expose just the records
          radarrQueue: radarrQueueResponse.data.records || [],
          sonarrQueue: sonarrQueueResponse.data.records || [],
        },
      });
    } catch (error) {
      console.log(error);
      response.status(500).json({ error: error.message });
    }
  });
});

/**
 * Webhook handler for Radarr and Sonarr import events
 * Creates notifications for all users when a movie or series is imported
 */
exports.mediaImportWebhook = functions.https.onRequest(
  async (request, response) => {
    cors(request, response, async () => {
      try {
        const eventType = request.body.eventType;
        const payload = request.body;

        if (!["Download", "Test"].includes(eventType)) {
          response.status(200).json({ message: "Event ignored" });
          return;
        }

        // Determine if it's Radarr (movie) or Sonarr (series)
        const isRadarr = payload.movie !== undefined;
        const isSonarr = payload.series !== undefined;

        if (!isRadarr && !isSonarr) {
          response.status(400).json({ error: "Invalid webhook payload" });
          return;
        }

        let title;
        let tmdbId;
        let service;
        let year;

        if (isRadarr && payload.movie) {
          title = payload.movie.title;
          tmdbId = payload.movie.tmdbId;
          year = payload.movie.year;
          service = "radarr";
        } else if (isSonarr && payload.series) {
          title = payload.series.title;
          tmdbId = payload.series.tmdbId;
          year = payload.series.year;
          service = "sonarr";
        } else {
          response.status(400).json({ error: "Missing movie or series data" });
          return;
        }

        // Get import requests for this tmdbId and mediaType
        const mediaType = isRadarr ? "movie" : "tv";
        const importRequestsSnapshot = await db
          .collection("import_requests")
          .where("tmdbId", "==", tmdbId)
          .where("mediaType", "==", mediaType)
          .where("deleted", "==", false)
          .get();

        if (importRequestsSnapshot.empty) {
          response
            .status(200)
            .json({ message: "No import requests found for this item" });
          return;
        }

        // Get unique user IDs from import requests and store request document IDs
        const userIds = new Set();
        const importRequestDocIds = [];
        importRequestsSnapshot.forEach((doc) => {
          const data = doc.data();
          if (data.userId) {
            userIds.add(data.userId);
            importRequestDocIds.push(doc.id);
          }
        });

        if (userIds.size === 0) {
          response.status(200).json({ message: "No users to notify" });
          return;
        }

        // Create notification for each user who requested the import
        const notificationPromises = Array.from(userIds).map((userId) => {
          const notificationRef = db.collection("notifications").doc();
          const now = admin.firestore.Timestamp.now();

          const notification = {
            id: notificationRef.id,
            userId: userId,
            type: "import",
            read: false,
            dismissed: false,
            importData: {
              mediaType: isRadarr ? "movie" : "tv",
              title: title,
              tmdbId: tmdbId,
              service: service,
              year: year,
            },
            message: `${title} has been added on the server`,
            createdAt: now,
            updatedAt: now,
            deleted: false,
          };

          return notificationRef.set(notification);
        });

        // Mark all import requests as deleted after notifications are created
        const deleteImportRequestPromises = importRequestDocIds.map((docId) => {
          return db.collection("import_requests").doc(docId).update({
            deleted: true,
            updatedAt: admin.firestore.Timestamp.now(),
          });
        });

        // Create notifications and delete import requests in parallel
        await Promise.all([
          ...notificationPromises,
          ...deleteImportRequestPromises,
        ]);

        response.status(200).json({
          message: `Notifications created for ${userIds.size} user(s)`,
          title: title,
        });
      } catch (error) {
        console.error("Webhook error:", error);
        response.status(500).json({ error: error.message });
      }
    });
  }
);

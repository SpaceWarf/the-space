const functions = require("firebase-functions");
const axios = require("axios");
const cors = require("cors")({ origin: true });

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
      const { plexUrl, radarrUrl, sonarrUrl } = request.body.data;

      if (!plexUrl || !radarrUrl || !sonarrUrl) {
        throw new Error("plexUrl, radarrUrl, and sonarrUrl are required");
      }

      // Query all three services in parallel
      const [plexResponse, radarrResponse, sonarrResponse] = await Promise.all([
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
      ]);

      response.status(200).json({
        data: {
          plex: plexResponse.data,
          radarr: radarrResponse.data,
          sonarr: sonarrResponse.data,
        },
      });
    } catch (error) {
      console.log(error);
      response.status(500).json({ error: error.message });
    }
  });
});

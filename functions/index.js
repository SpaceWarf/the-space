const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const axios = require('axios');
const { timingSafeEqual } = require('node:crypto');
const admin = require('firebase-admin');
const { fetchLibrary, fetchRecentlyAdded, validateRecentLimit, failureDiagnostic } = require('./jellyfin');
const seerr = require('./seerr');
const mediaRequests = require('./mediaRequests');
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();
/** @param {object} request @param {string[]} keys @returns {void} */
function validateRequest(request, keys) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const data = request.data;
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some(key => !keys.includes(key))) throw new HttpsError('invalid-argument', 'Invalid request.');
}
exports.getJellyfinRecentlyAdded = onCall({ secrets: ['JELLYFIN_API_KEY'] }, async request => {
  validateRequest(request, ['limit']);
  try { validateRecentLimit(request.data.limit); } catch { throw new HttpsError('invalid-argument', 'Limit must be an integer from 1 to 50.'); }
  try { return await fetchRecentlyAdded(request.data.limit); } catch (error) {
    console.warn('getJellyfinRecentlyAdded failed:', failureDiagnostic(error));
    throw new HttpsError('unavailable', 'Jellyfin is unavailable.');
  }
});
exports.getMediaDataV2 = onCall({ secrets: ['JELLYFIN_API_KEY', 'SEERR_API_KEY'] }, async request => {
  validateRequest(request, []);
  const [jellyfin, catalog] = await Promise.all([
    fetchLibrary().then(items => ({ items, error: null })).catch(error => {
      console.warn('Jellyfin fetch failed:', failureDiagnostic(error));
      return { items: [], error: 'Jellyfin is unavailable.' };
    }),
    seerr.fetchMedia().then(items => ({ items, error: null })).catch(() => ({ items: [], error: 'Seerr is unavailable. Acquisition data may be stale.' })),
  ]);
  return { jellyfin, seerr: catalog };
});
exports.requestMedia = onCall({ secrets: ['SEERR_API_KEY'] }, async request => {
  validateRequest(request, ['mediaType', 'tmdbId']);
  let identity;
  try { identity = seerr.validateIdentity(request.data); } catch { throw new HttpsError('invalid-argument', 'Invalid media identity.'); }
  try { return await mediaRequests.requestMedia(db, request.auth.uid, identity); } catch (error) {
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('unavailable', 'Seerr is unavailable. Refresh before retrying.');
  }
});
exports.deleteSeerrMedia = onCall({ secrets: ['SEERR_API_KEY'] }, async request => {
  validateRequest(request, ['mediaType', 'tmdbId', 'purpose', 'libraryItemId', 'removeLibraryItem']);
  try { seerr.validateIdentity({ mediaType: request.data.mediaType, tmdbId: request.data.tmdbId }); } catch { throw new HttpsError('invalid-argument', 'Invalid media identity.'); }
  try { return await mediaRequests.deleteMedia(db, request.auth.uid, request.data); } catch (error) {
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('unavailable', 'Unable to delete downloaded media. Refresh before retrying.');
  }
});
exports.seerrAvailabilityWebhook = onRequest({ secrets: ['SEERR_API_KEY', 'SEERR_WEBHOOK_SECRET'] }, async (request, response) => {
  if (request.method !== 'POST') { response.status(405).json({ error: 'POST required.' }); return; }
  const secret = process.env.SEERR_WEBHOOK_SECRET;
  const actual = Buffer.from(request.get('Authorization') || '');
  const expected = Buffer.from(`Bearer ${secret || ''}`);
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) { response.status(401).json({ error: 'Unauthorized.' }); return; }
  let identity;
  try { identity = mediaRequests.parseAvailabilityEvent(request.body); } catch { response.status(400).json({ error: 'Invalid event.' }); return; }
  try {
    if (identity) await mediaRequests.completeAvailability(db, identity);
    response.status(200).json({ message: identity ? 'Availability processed.' : 'Event acknowledged.' });
  } catch { response.status(503).json({ error: 'Availability processing failed. Retry later.' }); }
});
exports.getLetterboxdRss = onCall(async request => {
  validateRequest(request, ['username']);
  const username = typeof request.data.username === 'string' ? request.data.username.trim() : '';
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(username)) throw new HttpsError('invalid-argument', 'Invalid Letterboxd username.');
  let url = new URL(`https://letterboxd.com/${encodeURIComponent(username)}/rss/`);
  try {
    for (let redirects = 0; redirects <= 3; redirects++) {
      const result = await axios.get(url.href, { timeout: 30000, maxRedirects: 0, responseType: 'text', maxContentLength: 2 * 1024 * 1024, validateStatus: code => code >= 200 && code < 400 });
      if (result.status >= 300 && result.status < 400) {
        if (!result.headers.location || redirects === 3) throw new Error('Invalid redirect.');
        url = new URL(result.headers.location, url);
        if (url.protocol !== 'https:' || url.hostname !== 'letterboxd.com' || url.port || url.username || url.password || url.search || url.hash || url.pathname !== `/${username}/rss/`) throw new Error('Untrusted redirect.');
        continue;
      }
      if (typeof result.data !== 'string') throw new Error('Invalid feed.');
      return result.data;
    }
  } catch { throw new HttpsError('unavailable', 'Letterboxd feed is unavailable.'); }
  throw new HttpsError('unavailable', 'Letterboxd feed is unavailable.');
});

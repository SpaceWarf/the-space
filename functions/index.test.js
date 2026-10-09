const { test, mock, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const seerr = require('./seerr');
const endpoints = require('./index');
afterEach(() => mock.restoreAll());
test('media operations are authenticated second-generation functions', async () => {
  for (const name of ['getMediaDataV2', 'requestMedia', 'deleteSeerrMedia', 'getLetterboxdRss']) {
    assert.equal(endpoints[name].__endpoint.platform, 'gcfv2');
    await assert.rejects(endpoints[name].run({ data: {} }), e => e.code === 'unauthenticated');
  }
});
test('service callables bind server-only secrets', () => {
  for (const [name, secrets] of [['getMediaDataV2', ['SEERR_API_KEY']], ['requestMedia', ['SEERR_API_KEY']], ['deleteSeerrMedia', ['SEERR_API_KEY']], ['seerrAvailabilityWebhook', ['SEERR_API_KEY', 'SEERR_WEBHOOK_SECRET']]]) {
    for (const key of secrets) assert.ok(endpoints[name].__endpoint.secretEnvironmentVariables.some(secret => secret.key === key));
  }
});
test('catalog rejects browser URLs and queries only Seerr with safe failure data', async () => {
  await assert.rejects(endpoints.getMediaDataV2.run({ auth: { uid: 'user' }, data: { radarrUrl: 'https://bad.test' } }), e => e.code === 'invalid-argument');
  const get = mock.method(axios, 'get', async () => { throw new Error('Unexpected HTTP request'); });
  mock.method(seerr, 'fetchMedia', async () => { throw new Error('private-key'); });
  const data = await endpoints.getMediaDataV2.run({ auth: { uid: 'user' }, data: {} });
  assert.equal(data.jellyfin, undefined);
  assert.equal(get.mock.callCount(), 0);
  assert.deepEqual(endpoints.getMediaDataV2.__endpoint.secretEnvironmentVariables.map(secret => secret.key), ['SEERR_API_KEY']);
  assert.ok(data.seerr.error);
  assert.equal(JSON.stringify(data).includes('private-key'), false);
});
test('invalid identity and forged request user rejected', async () => {
  for (const data of [null, { mediaType: 'movie', tmdbId: 0 }, { mediaType: 'movie', tmdbId: 123, userId: 'forged' }]) {
    await assert.rejects(endpoints.requestMedia.run({ auth: { uid: 'user' }, data }), e => e.code === 'invalid-argument');
  }
});
test('Letterboxd refuses URLs and path traversal', async () => {
  for (const username of ['', '../admin', 'https://bad.test', 'member/name']) await assert.rejects(endpoints.getLetterboxdRss.run({ auth: { uid: 'user' }, data: { username } }), e => e.code === 'invalid-argument');
  mock.method(axios, 'get', async (url, config) => {
    assert.equal(url, 'https://letterboxd.com/member/rss/');
    assert.equal(config.maxRedirects, 0);
    return { status: 200, data: '<rss />' };
  });
  assert.equal(await endpoints.getLetterboxdRss.run({ auth: { uid: 'user' }, data: { username: 'member' } }), '<rss />');
});
test('legacy arbitrary proxies and downloader webhook are absent', () => {
  for (const name of ['serverSideGet', 'serverSidePost', 'serverSideDelete', 'getMediaData', 'mediaImportWebhook', 'getJellyfinRecentlyAdded']) assert.equal(endpoints[name], undefined);
});
test('webhook rejects bad auth before service access', async () => {
  process.env.SEERR_WEBHOOK_SECRET = 'test-secret';
  const complete = mock.method(seerr, 'fetchDetails', async () => { throw new Error('Should not run'); });
  let status;
  const response = { status(value) { status = value; return this; }, json() {} };
  await endpoints.seerrAvailabilityWebhook({ method: 'POST', get: () => 'Bearer bad', body: {} }, response);
  assert.equal(status, 401);
  await endpoints.seerrAvailabilityWebhook({ method: 'POST', get: () => 'Bearer test-secret', body: { notificationType: 'TEST_NOTIFICATION' } }, response);
  assert.equal(status, 200);
  assert.equal(complete.mock.callCount(), 0);
});
test('Letterboxd never follows an off-origin redirect', async () => {
  const get = mock.method(axios, 'get', async () => ({ status: 302, headers: { location: 'https://private-downloader.test' } }));
  await assert.rejects(endpoints.getLetterboxdRss.run({ auth: { uid: 'user' }, data: { username: 'member' } }), e => e.code === 'unavailable');
  assert.equal(get.mock.callCount(), 1);
});

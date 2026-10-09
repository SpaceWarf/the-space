const { test, mock, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const seerr = require('./seerr');
const endpoints = require('./index');
const logger = require('firebase-functions/logger');
const mediaRequests = require('./mediaRequests');
afterEach(() => mock.restoreAll());
test('invalid webhook logs bounded body diagnostics with credential fields redacted', async () => {
  const warn = mock.method(logger, 'warn', () => {});
  const response = { status() { return this; }, json() {} };
  for (const body of [
    { notificationType: 'ItemAdded', mediaType: 'movie', tmdbId: '', nested: { apiKey: 'private-key' } },
    JSON.stringify({ notificationType: 'ItemAdded', mediaType: 'movie', tmdbId: '', token: 'private-token' }),
    Buffer.from('not json ' + 'x'.repeat(5000)),
  ]) {
    await endpoints.seerrAvailabilityWebhook({ method: 'POST', get: () => 'text/plain', body }, response);
  }
  const diagnostics = warn.mock.calls.map(call => call.arguments[1]);
  assert.equal(diagnostics[0].contentType, 'text/plain');
  assert.equal(diagnostics[0].bodyType, 'object');
  assert.ok(diagnostics[0].body.includes('"tmdbId":""'));
  assert.ok(diagnostics[0].body.includes('[REDACTED]'));
  assert.equal(diagnostics[1].bodyType, 'string');
  assert.ok(diagnostics[1].body.includes('"notificationType":"ItemAdded"'));
  assert.equal(diagnostics[2].bodyType, 'buffer');
  assert.ok(diagnostics[2].body.startsWith('not json '));
  assert.ok(diagnostics[2].body.length <= 4096);
  assert.equal(diagnostics[2].bodyTruncated, true);
  assert.equal(JSON.stringify(diagnostics).includes('private-'), false);
});
test('media operations are authenticated second-generation functions', async () => {
  for (const name of ['getMediaDataV2', 'requestMedia', 'deleteSeerrMedia', 'getLetterboxdRss']) {
    assert.equal(endpoints[name].__endpoint.platform, 'gcfv2');
    await assert.rejects(endpoints[name].run({ data: {} }), e => e.code === 'unauthenticated');
  }
});
test('service callables bind server-only secrets', () => {
  for (const [name, secrets] of [['getMediaDataV2', ['SEERR_API_KEY']], ['requestMedia', ['SEERR_API_KEY']], ['deleteSeerrMedia', ['SEERR_API_KEY']], ['seerrAvailabilityWebhook', ['SEERR_API_KEY']]]) {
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
test('webhook accepts valid events without Authorization and ignores unsupported events', async () => {
  const info = mock.method(logger, 'info', () => {});
  const complete = mock.method(mediaRequests, 'completeAvailability', async () => {});
  let status;
  const response = { status(value) { status = value; return this; }, json() {} };
  await endpoints.seerrAvailabilityWebhook({ method: 'POST', get: () => undefined, body: { notificationType: 'ItemAdded', mediaType: 'movie', tmdbId: '123' } }, response);
  assert.equal(status, 200);
  assert.deepEqual(complete.mock.calls[0].arguments[1], { mediaType: 'movie', tmdbId: 123 });
  await endpoints.seerrAvailabilityWebhook({ method: 'POST', get: () => undefined, body: { notificationType: 'TEST_NOTIFICATION' } }, response);
  assert.equal(status, 200);
  assert.equal(complete.mock.callCount(), 1);
  const ignored = info.mock.calls.find(call => call.arguments[0] === 'Availability webhook ignored').arguments[1];
  assert.equal(ignored.body, '{"notificationType":"TEST_NOTIFICATION"}');
  assert.equal(ignored.bodyType, 'object');
  assert.deepEqual(endpoints.seerrAvailabilityWebhook.__endpoint.secretEnvironmentVariables.map(secret => secret.key), ['SEERR_API_KEY']);
});
test('Letterboxd never follows an off-origin redirect', async () => {
  const get = mock.method(axios, 'get', async () => ({ status: 302, headers: { location: 'https://private-downloader.test' } }));
  await assert.rejects(endpoints.getLetterboxdRss.run({ auth: { uid: 'user' }, data: { username: 'member' } }), e => e.code === 'unavailable');
  assert.equal(get.mock.callCount(), 1);
});
test('webhook logs rejection and processing failure without credentials or raw errors', async () => {
  const info = mock.method(logger, 'info', () => {});
  const warn = mock.method(logger, 'warn', () => {});
  const error = mock.method(logger, 'error', () => {});
  const response = { status() { return this; }, json() {} };
  await endpoints.seerrAvailabilityWebhook({ method: 'GET', get: () => 'Bearer private-token', body: { secret: 'private-payload' } }, response);
  mock.method(mediaRequests, 'completeAvailability', async () => { throw new Error('private-error'); });
  await endpoints.seerrAvailabilityWebhook({ method: 'POST', get: () => 'Bearer test-secret', body: { notificationType: 'ItemAdded', mediaType: 'movie', tmdbId: '123' } }, response);
  assert.ok(warn.mock.calls.some(call => call.arguments[1]?.reason === 'method_not_allowed'));
  assert.ok(error.mock.calls.some(call => call.arguments[1]?.tmdbId === 123));
  const logs = JSON.stringify([...info.mock.calls, ...warn.mock.calls, ...error.mock.calls].map(call => call.arguments));
  for (const secret of ['private-token', 'private-payload', 'private-error', 'test-secret']) assert.equal(logs.includes(secret), false);
});

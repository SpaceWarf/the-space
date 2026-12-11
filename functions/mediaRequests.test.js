const { test, mock, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const seerr = require('./seerr');
const logger = require('firebase-functions/logger');
const { requestMedia, completeAvailability, parseAvailabilityEvent, deleteMedia } = require('./mediaRequests');
afterEach(() => mock.restoreAll());
function makeDb(seed = {}) {
  const records = new Map(Object.entries(seed).flatMap(([table, docs]) => Object.entries(docs).map(([id, data]) => [`${table}/${id}`, data])));
  let transaction = Promise.resolve();
  const db = { collection(table) {
    const collection = { doc(id) { const key = `${table}/${id}`; return { id, async get() { return { id, ref: this, exists: records.has(key), data: () => records.get(key) }; }, async set(data, options) { records.set(key, options?.merge ? { ...records.get(key), ...data } : data); }, async update(data) { records.set(key, { ...records.get(key), ...data }); } }; },
      where(field, op, value) { return query([[field, value]]); } };
    function query(filters) { return { where(field, op, value) { return query([...filters, [field, value]]); }, async get() { const docs = []; for (const [key, data] of records) if (key.startsWith(`${table}/`) && filters.every(([field, value]) => data[field] === value)) docs.push(await collection.doc(key.slice(table.length + 1)).get()); return { docs, empty: !docs.length }; } }; }
    return collection;
  }, runTransaction(fn) { const result = transaction.then(() => fn({ get: ref => ref.get(), set: (ref, data, options) => ref.set(data, options), update: (ref, data) => ref.update(data) })); transaction = result.catch(() => {}); return result; } };
  return db;
}
const identity = { mediaType: 'movie', tmdbId: 123 };
const media = { ...identity, id: 81, status: 'processing', requests: [{ id: 9, status: 'approved' }], downloads: [], seasons: [] };
test('records authenticated intent before submission and reuses active requests', async () => {
  const db = makeDb();
  let existing = false;
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: existing ? media : null, managed: existing }));
  const post = mock.method(seerr, 'submitRequest', async () => {
    assert.equal((await db.collection('import_requests').doc('alice_movie_123').get()).data().userId, 'alice');
    existing = true;
  });
  assert.equal((await requestMedia(db, 'alice', identity)).outcome, 'submitted');
  assert.equal((await requestMedia(db, 'bob', identity)).outcome, 'existing');
  assert.equal(post.mock.callCount(), 1);
});
test('ambiguous POST stays reconciling without blind retry', async () => {
  const db = makeDb();
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: null, managed: false }));
  const post = mock.method(seerr, 'submitRequest', async () => { throw new Error('Timeout'); });
  assert.equal((await requestMedia(db, 'alice', identity)).outcome, 'reconciling');
  assert.equal((await requestMedia(db, 'bob', identity)).outcome, 'reconciling');
  assert.equal(post.mock.callCount(), 1);
});
test('availability delivers once and completes subscriptions transactionally', async () => {
  const db = makeDb({ import_requests: { one: { ...identity, userId: 'alice', generation: 1, deleted: false } } });
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: { ...media, status: 'partial' }, managed: true }));
  await completeAvailability(db, identity);
  await completeAvailability(db, identity);
  assert.equal((await db.collection('notifications').doc('seerr_one_1').get()).data().importData.service, 'seerr');
  assert.equal((await db.collection('import_requests').doc('one').get()).data().deleted, true);
});
test('availability notifies subscribers before Seerr marks media available', async () => {
  for (const snapshot of [media, null]) {
    const db = makeDb({ import_requests: { one: { ...identity, userId: 'alice', generation: 1, deleted: false } } });
    mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: snapshot, managed: false }));
    await completeAvailability(db, identity);
    const notification = (await db.collection('notifications').doc('seerr_one_1').get()).data();
    assert.equal(notification?.userId, 'alice');
    assert.equal(notification?.importData.title, 'Example');
    assert.equal((await db.collection('import_requests').doc('one').get()).data().state, 'completed');
    mock.restoreAll();
  }
});
test('availability logs subscriber count and committed notification outcome', async () => {
  const info = mock.method(logger, 'info', () => {});
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: null }));
  const db = makeDb({ import_requests: { one: { ...identity, userId: 'alice', deleted: false } } });
  await completeAvailability(db, identity);
  await completeAvailability(db, identity);
  assert.ok(info.mock.calls.some(call => call.arguments[1]?.subscriberCount === 1));
  assert.ok(info.mock.calls.some(call => call.arguments[0] === 'Availability notification created'));
  assert.ok(info.mock.calls.some(call => call.arguments[1]?.subscriberCount === 0));
});
test('parses only supported authenticated event bodies', () => {
  assert.deepEqual(parseAvailabilityEvent({ notificationType: 'ItemAdded', mediaType: 'movie', tmdbId: '123' }), identity);
  assert.deepEqual(parseAvailabilityEvent({ notificationType: 'ItemAdded', mediaType: 'tv', tmdbId: '123' }), { mediaType: 'tv', tmdbId: 123 });
  assert.equal(parseAvailabilityEvent({ notificationType: 'ItemAdded', mediaType: 'Episode', tmdbId: '456' }), null);
  assert.equal(parseAvailabilityEvent({ notificationType: 'ItemAdded', mediaType: 'Season', tmdbId: '' }), null);
  assert.equal(parseAvailabilityEvent({ notificationType: 'TEST_NOTIFICATION' }), null);
  for (const tmdbId of ['1e3', ' 123 ', '0', '12x']) assert.throws(() => parseAvailabilityEvent({ notificationType: 'ItemAdded', mediaType: 'movie', tmdbId }));
});
test('physical deletion rejects the retired orphan purpose and other active users before HTTP', async () => {
  const db = makeDb({ items: { other: { ...identity, userId: 'bob', status: 'watching', deleted: false } } });
  const del = mock.method(seerr, 'deleteMediaFiles', async () => {});
  await assert.rejects(deleteMedia(db, 'alice', { ...identity, purpose: 'orphan' }), e => e.code === 'invalid-argument');
  await assert.rejects(deleteMedia(db, 'alice', { ...identity, purpose: 'collection' }), e => e.code === 'failed-precondition');
  assert.equal(del.mock.callCount(), 0);
});
test('combined deletion uses internal id and retains library on remote failure', async () => {
  const db = makeDb({ items: { mine: { ...identity, userId: 'alice', status: 'watched', deleted: false } } });
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media, managed: true }));
  mock.method(seerr, 'deleteMediaFiles', async id => { assert.equal(id, 81); throw new Error('Remote failed'); });
  await assert.rejects(deleteMedia(db, 'alice', { ...identity, purpose: 'library', libraryItemId: 'mine', removeLibraryItem: true }));
  assert.equal((await db.collection('items').doc('mine').get()).data().deleted, false);
});
test('admin locks cannot be bypassed; combined deletion succeeds after fresh checks', async () => {
  const db = makeDb({ items: { mine: { ...identity, userId: 'alice', status: 'watching', deleted: false } }, item_delete_locks: { lock: { tmdbId: 123, adminLocked: true, count: 1, deleted: false } } });
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media, managed: true }));
  mock.method(seerr, 'deleteMediaFiles', async () => {});
  const input = { ...identity, purpose: 'library', libraryItemId: 'mine', removeLibraryItem: true };
  await assert.rejects(deleteMedia(db, 'alice', input), e => e.code === 'failed-precondition');
  await db.collection('item_delete_locks').doc('lock').update({ adminLocked: false });
  assert.equal((await deleteMedia(db, 'alice', input)).libraryItemDeleted, true);
  assert.equal((await db.collection('item_delete_locks').doc('lock').get()).data().count, 0);
});
test('concurrent subscribers create only one upstream request', async () => {
  const db = makeDb();
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: null, managed: false }));
  const post = mock.method(seerr, 'submitRequest', async () => {});
  await Promise.all([requestMedia(db, 'alice', identity), requestMedia(db, 'bob', identity)]);
  assert.equal(post.mock.callCount(), 1);
});
test('definitive rejection cancels only that new subscription', async () => {
  const db = makeDb({ import_requests: { legacy: { ...identity, userId: 'bob', deleted: false } } });
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: null, managed: false }));
  mock.method(seerr, 'submitRequest', async () => { throw { response: { status: 403 } }; });
  await assert.rejects(requestMedia(db, 'alice', identity));
  assert.equal((await db.collection('import_requests').doc('alice_movie_123').get()).data().deleted, true);
  assert.equal((await db.collection('import_requests').doc('legacy').get()).data().deleted, false);
});
test('fast availability completion is not reverted by the POST response', async () => {
  const db = makeDb();
  let available = false;
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: available ? { ...media, status: 'available' } : null, managed: available }));
  mock.method(seerr, 'submitRequest', async () => { available = true; await completeAvailability(db, identity); });
  await requestMedia(db, 'alice', identity);
  assert.equal((await db.collection('import_requests').doc('alice_movie_123').get()).data().state, 'completed');
});
test('Jellyfin-only unmanaged media is never reported deleted', async () => {
  const db = makeDb();
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: null, managed: false }));
  const del = mock.method(seerr, 'deleteMediaFiles', async () => {});
  await assert.rejects(deleteMedia(db, 'alice', { ...identity, purpose: 'collection' }), e => e.code === 'failed-precondition');
  assert.equal(del.mock.callCount(), 0);
});
test('post-delete library failure reports partial result', async () => {
  const db = makeDb({ items: { mine: { ...identity, userId: 'alice', status: 'watched', deleted: false } } });
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media, managed: true }));
  mock.method(seerr, 'deleteMediaFiles', async () => {});
  mock.method(db, 'runTransaction', async () => { throw new Error('Database failed'); });
  const result = await deleteMedia(db, 'alice', { ...identity, purpose: 'library', libraryItemId: 'mine', removeLibraryItem: true });
  assert.equal(result.filesDeleted, true);
  assert.equal(result.libraryItemDeleted, false);
  assert.match(result.error, /library cleanup failed/);
});
test('blocklisted submission cancels the new intent', async () => {
  const db = makeDb();
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: { ...media, status: 'blocklisted' }, managed: false }));
  await assert.rejects(requestMedia(db, 'alice', identity));
  assert.equal((await db.collection('import_requests').doc('alice_movie_123').get()).data().deleted, true);
});
test('failed explicit retry does not cancel a preexisting active intent', async () => {
  const db = makeDb({ import_requests: { alice_movie_123: { ...identity, userId: 'alice', generation: 1, state: 'active', deleted: false } } });
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: null, managed: false }));
  mock.method(seerr, 'submitRequest', async () => { throw { response: { status: 400 } }; });
  await assert.rejects(requestMedia(db, 'alice', identity));
  assert.equal((await db.collection('import_requests').doc('alice_movie_123').get()).data().deleted, false);
});
test('lease winner reconciles again before posting a stale initial snapshot', async () => {
  const db = makeDb();
  let calls = 0;
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: ++calls > 1 ? media : null, managed: true }));
  const post = mock.method(seerr, 'submitRequest', async () => {});
  const result = await requestMedia(db, 'alice', identity);
  assert.equal(result.outcome, 'existing');
  assert.equal(post.mock.callCount(), 0);
});
test('notification write failure keeps subscriber active for a retry', async () => {
  const db = makeDb({ import_requests: { one: { ...identity, userId: 'alice', generation: 1, deleted: false } } });
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: { ...media, status: 'available' }, managed: true }));
  mock.method(db, 'runTransaction', async () => { throw new Error('Notification write failed'); });
  await assert.rejects(completeAvailability(db, identity));
  assert.equal((await db.collection('import_requests').doc('one').get()).data().deleted, false);
});
test('new subscription after completion gets its own notification generation', async () => {
  const db = makeDb({ import_requests: { alice_movie_123: { ...identity, userId: 'alice', generation: 1, state: 'completed', deleted: true } } });
  mock.method(seerr, 'fetchDetails', async () => ({ title: 'Example', year: 2026, media: { ...media, status: 'available' }, managed: true }));
  assert.equal((await requestMedia(db, 'alice', identity)).outcome, 'available');
  assert.equal((await db.collection('notifications').doc('seerr_alice_movie_123_2').get()).exists, true);
});

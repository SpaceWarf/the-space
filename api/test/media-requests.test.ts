import { test, mock, afterEach, describe } from "node:test";
import assert from "node:assert/strict";
import type { Firestore } from "firebase-admin/firestore";
import { clients } from "../src/clients";
import {
  requestMedia,
  completeAvailability,
  parseAvailabilityEvent,
  deleteMedia,
  type Logger,
} from "../src/media-requests";
import type { MediaIdentity } from "../src/media-requests";
import type { SeerrMedia } from "../src/seerr";
import { ApiError } from "../src/errors";

const originalClients = { ...clients };
const silentLogger: Logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

afterEach(() => {
  mock.restoreAll();
  Object.assign(clients, originalClients);
});

/** In-memory Firestore fake, ported from functions/mediaRequests.test.js. */
function makeDb(seed: Record<string, Record<string, Record<string, unknown>>> = {}): Firestore {
  const records = new Map(
    Object.entries(seed).flatMap(([table, docs]) =>
      Object.entries(docs).map(([id, data]) => [`${table}/${id}`, data]),
    ),
  );
  let transaction: Promise<unknown> = Promise.resolve();
  const db = {
    collection(table: string) {
      const collection = {
        doc(id: string) {
          const key = `${table}/${id}`;
          return {
            id,
            ref: this,
            async get() {
              return { id, ref: this, exists: records.has(key), data: () => records.get(key) };
            },
            set: async (data: Record<string, unknown>, options?: { merge?: boolean }) => {
              records.set(key, options?.merge ? { ...records.get(key), ...data } : data);
            },
            update: async (data: Record<string, unknown>) => {
              records.set(key, { ...records.get(key), ...data });
            },
          };
        },
        where(field: string, _op: string, value: unknown) {
          return query([[field, value]]);
        },
      };
      function query(filters: [string, unknown][]) {
        return {
          where(field: string, _op: string, value: unknown) {
            return query([...filters, [field, value]]);
          },
          async get() {
            const docs: { id: string; ref: unknown; data: () => Record<string, unknown> | undefined }[] = [];
            for (const [key, data] of records)
              if (key.startsWith(`${table}/`) && filters.every(([field, value]) => data[field] === value))
                docs.push(await collection.doc(key.slice(table.length + 1)).get());
            return { docs, empty: !docs.length };
          },
        };
      }
      return collection;
    },
    runTransaction(fn: (tx: unknown) => Promise<unknown>) {
      const result = transaction.then(() =>
        fn({
          get: (ref: { get: () => Promise<unknown> }) => ref.get(),
          set: (ref: { set: (data: unknown, options?: unknown) => Promise<unknown> }, data: unknown, options?: unknown) =>
            ref.set(data, options),
          update: (ref: { update: (data: unknown) => Promise<unknown> }, data: unknown) => ref.update(data),
        }),
      );
      transaction = result.catch(() => {});
      return result;
    },
  };
  return db as unknown as Firestore;
}

const identity: MediaIdentity = { mediaType: "movie", tmdbId: 123 };
const media: SeerrMedia = {
  ...identity,
  id: 81,
  status: "processing",
  requests: [{ id: 9, status: "approved" }],
  downloads: [],
  seasons: [],
};

function code(error: unknown): string | undefined {
  return error instanceof ApiError ? error.code : undefined;
}

describe("media requests", () => {
  test("records authenticated intent before submission and reuses active requests", async () => {
    const db = makeDb();
    let existing = false;
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: existing ? media : null, managed: existing });
    const post = mock.method(clients, "submitRequest", async () => {
      assert.equal((await db.collection("import_requests").doc("alice_movie_123").get()).data()?.userId, "alice");
      existing = true;
    });
    assert.equal((await requestMedia(db, "alice", identity)).outcome, "submitted");
    assert.equal((await requestMedia(db, "bob", identity)).outcome, "existing");
    assert.equal(post.mock.callCount(), 1);
  });

  test("ambiguous POST stays reconciling without blind retry", async () => {
    const db = makeDb();
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: null, managed: false });
    const post = mock.method(clients, "submitRequest", async () => {
      throw new Error("Timeout");
    });
    assert.equal((await requestMedia(db, "alice", identity)).outcome, "reconciling");
    assert.equal((await requestMedia(db, "bob", identity)).outcome, "reconciling");
    assert.equal(post.mock.callCount(), 1);
  });

  test("availability delivers once and completes subscriptions transactionally", async () => {
    const db = makeDb({ import_requests: { one: { ...identity, userId: "alice", generation: 1, deleted: false } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: { ...media, status: "partial" }, managed: true });
    await completeAvailability(db, identity, silentLogger);
    await completeAvailability(db, identity, silentLogger);
    assert.equal(
      ((await db.collection("notifications").doc("seerr_one_1").get()).data()
        ?.importData as Record<string, unknown>)?.service,
      "seerr",
    );
    assert.equal((await db.collection("import_requests").doc("one").get()).data()?.deleted, true);
  });

  test("availability notifies subscribers before Seerr marks media available", async () => {
    for (const snapshot of [media, null]) {
      const db = makeDb({ import_requests: { one: { ...identity, userId: "alice", generation: 1, deleted: false } } });
      clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: snapshot, managed: false });
      await completeAvailability(db, identity, silentLogger);
      const notification = (await db.collection("notifications").doc("seerr_one_1").get()).data();
      assert.equal(notification?.userId, "alice");
      assert.equal((notification?.importData as Record<string, unknown>)?.title, "Example");
      assert.equal((await db.collection("import_requests").doc("one").get()).data()?.state, "completed");
    }
  });

  test("availability logs subscriber count and committed notification outcome", async () => {
    const calls: [string, Record<string, unknown> | undefined][] = [];
    const logger: Logger = {
      info: (message, context) =>
        calls.push([message, context as Record<string, unknown> | undefined]),
      warn: () => {},
      error: () => {},
    };
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: null, managed: false });
    const db = makeDb({ import_requests: { one: { ...identity, userId: "alice", deleted: false } } });
    await completeAvailability(db, identity, logger);
    await completeAvailability(db, identity, logger);
    assert.ok(calls.some(([message, context]) => message === "Availability subscribers found" && context?.subscriberCount === 1));
    assert.ok(calls.some(([message]) => message === "Availability notification created"));
    assert.ok(calls.some(([message, context]) => message === "Availability subscribers found" && context?.subscriberCount === 0));
  });

  test("parses only supported authenticated event bodies", () => {
    assert.deepEqual(parseAvailabilityEvent({ notificationType: "ItemAdded", mediaType: "movie", tmdbId: "123" }), identity);
    assert.deepEqual(parseAvailabilityEvent({ notificationType: "ItemAdded", mediaType: "tv", tmdbId: "123" }), { mediaType: "tv", tmdbId: 123 });
    assert.equal(parseAvailabilityEvent({ notificationType: "ItemAdded", mediaType: "Episode", tmdbId: "456" }), null);
    assert.equal(parseAvailabilityEvent({ notificationType: "ItemAdded", mediaType: "Season", tmdbId: "" }), null);
    assert.equal(parseAvailabilityEvent({ notificationType: "TEST_NOTIFICATION" }), null);
    for (const tmdbId of ["1e3", " 123 ", "0", "12x"])
      assert.throws(() => parseAvailabilityEvent({ notificationType: "ItemAdded", mediaType: "movie", tmdbId }));
  });

  test("physical deletion rejects the retired orphan purpose and other active users before HTTP", async () => {
    const db = makeDb({ items: { other: { ...identity, userId: "bob", status: "watching", deleted: false } } });
    const del = mock.method(clients, "deleteMediaFiles", async () => {});
    await assert.rejects(deleteMedia(db, "alice", { ...identity, purpose: "orphan" as "library" }), (error: unknown) => code(error) === "invalid-argument");
    await assert.rejects(deleteMedia(db, "alice", { ...identity, purpose: "collection" }), (error: unknown) => code(error) === "failed-precondition");
    assert.equal(del.mock.callCount(), 0);
  });

  test("combined deletion uses internal id and retains library on remote failure", async () => {
    const db = makeDb({ items: { mine: { ...identity, userId: "alice", status: "watched", deleted: false } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media, managed: true });
    mock.method(clients, "deleteMediaFiles", async (id: number) => {
      assert.equal(id, 81);
      throw new Error("Remote failed");
    });
    await assert.rejects(deleteMedia(db, "alice", { ...identity, purpose: "library", libraryItemId: "mine", removeLibraryItem: true }));
    assert.equal((await db.collection("items").doc("mine").get()).data()?.deleted, false);
  });

  test("admin locks cannot be bypassed; combined deletion succeeds after fresh checks", async () => {
    const db = makeDb({
      items: { mine: { ...identity, userId: "alice", status: "watching", deleted: false } },
      item_delete_locks: { lock: { tmdbId: 123, adminLocked: true, count: 1, deleted: false } },
    });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media, managed: true });
    mock.method(clients, "deleteMediaFiles", async () => {});
    const input = { ...identity, purpose: "library" as const, libraryItemId: "mine", removeLibraryItem: true };
    await assert.rejects(deleteMedia(db, "alice", input), (error: unknown) => code(error) === "failed-precondition");
    await db.collection("item_delete_locks").doc("lock").update({ adminLocked: false });
    assert.equal((await deleteMedia(db, "alice", input)).libraryItemDeleted, true);
    assert.equal((await db.collection("item_delete_locks").doc("lock").get()).data()?.count, 0);
  });

  test("concurrent subscribers create only one upstream request", async () => {
    const db = makeDb();
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: null, managed: false });
    const post = mock.method(clients, "submitRequest", async () => {});
    await Promise.all([requestMedia(db, "alice", identity), requestMedia(db, "bob", identity)]);
    assert.equal(post.mock.callCount(), 1);
  });

  test("definitive rejection cancels only that new subscription", async () => {
    const db = makeDb({ import_requests: { legacy: { ...identity, userId: "bob", deleted: false } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: null, managed: false });
    mock.method(clients, "submitRequest", async () => {
      throw { response: { status: 403 } };
    });
    await assert.rejects(requestMedia(db, "alice", identity));
    assert.equal((await db.collection("import_requests").doc("alice_movie_123").get()).data()?.deleted, true);
    assert.equal((await db.collection("import_requests").doc("legacy").get()).data()?.deleted, false);
  });

  test("fast availability completion is not reverted by the POST response", async () => {
    const db = makeDb();
    let available = false;
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: available ? { ...media, status: "available" } : null, managed: available });
    mock.method(clients, "submitRequest", async () => {
      available = true;
      await completeAvailability(db, identity, silentLogger);
    });
    await requestMedia(db, "alice", identity);
    assert.equal((await db.collection("import_requests").doc("alice_movie_123").get()).data()?.state, "completed");
  });

  test("Jellyfin-only unmanaged media is never reported deleted", async () => {
    const db = makeDb();
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: null, managed: false });
    const del = mock.method(clients, "deleteMediaFiles", async () => {});
    await assert.rejects(deleteMedia(db, "alice", { ...identity, purpose: "collection" }), (error: unknown) => code(error) === "failed-precondition");
    assert.equal(del.mock.callCount(), 0);
  });

  test("post-delete library failure reports partial result", async () => {
    const db = makeDb({ items: { mine: { ...identity, userId: "alice", status: "watched", deleted: false } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media, managed: true });
    mock.method(clients, "deleteMediaFiles", async () => {});
    db.runTransaction = (async () => {
      throw new Error("Database failed");
    }) as typeof db.runTransaction;
    const result = await deleteMedia(db, "alice", { ...identity, purpose: "library", libraryItemId: "mine", removeLibraryItem: true });
    assert.equal(result.filesDeleted, true);
    assert.equal(result.libraryItemDeleted, false);
    assert.match(result.error ?? "", /library cleanup failed/);
  });

  test("blocklisted submission cancels the new intent", async () => {
    const db = makeDb();
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: { ...media, status: "blocklisted" }, managed: false });
    await assert.rejects(requestMedia(db, "alice", identity));
    assert.equal((await db.collection("import_requests").doc("alice_movie_123").get()).data()?.deleted, true);
  });

  test("failed explicit retry does not cancel a preexisting active intent", async () => {
    const db = makeDb({ import_requests: { alice_movie_123: { ...identity, userId: "alice", generation: 1, state: "active", deleted: false } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: null, managed: false });
    mock.method(clients, "submitRequest", async () => {
      throw { response: { status: 400 } };
    });
    await assert.rejects(requestMedia(db, "alice", identity));
    assert.equal((await db.collection("import_requests").doc("alice_movie_123").get()).data()?.deleted, false);
  });

  test("lease winner reconciles again before posting a stale initial snapshot", async () => {
    const db = makeDb();
    let calls = 0;
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: ++calls > 1 ? media : null, managed: true });
    const post = mock.method(clients, "submitRequest", async () => {});
    const result = await requestMedia(db, "alice", identity);
    assert.equal(result.outcome, "existing");
    assert.equal(post.mock.callCount(), 0);
  });

  test("notification write failure keeps subscriber active for a retry", async () => {
    const db = makeDb({ import_requests: { one: { ...identity, userId: "alice", generation: 1, deleted: false } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: { ...media, status: "available" }, managed: true });
    db.runTransaction = (async () => {
      throw new Error("Notification write failed");
    }) as typeof db.runTransaction;
    await assert.rejects(completeAvailability(db, identity, silentLogger));
    assert.equal((await db.collection("import_requests").doc("one").get()).data()?.deleted, false);
  });

  test("new subscription after completion gets its own notification generation", async () => {
    const db = makeDb({ import_requests: { alice_movie_123: { ...identity, userId: "alice", generation: 1, state: "completed", deleted: true } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: { ...media, status: "available" }, managed: true });
    assert.equal((await requestMedia(db, "alice", identity)).outcome, "available");
    assert.equal((await db.collection("notifications").doc("seerr_alice_movie_123_2").get()).exists, true);
  });

  test("season-scoped TV requests bypass the available short-circuit", async () => {
    const db = makeDb();
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: { ...media, mediaType: "tv", status: "partial" }, managed: true });
    const post = mock.method(clients, "submitRequest", async () => {});
    const result = await requestMedia(db, "alice", { mediaType: "tv", tmdbId: 123 }, [2, 1]);
    assert.equal(result.outcome, "submitted");
    assert.equal(post.mock.callCount(), 1);
    // Seasons arrive normalized: sorted and de-duplicated.
    assert.deepEqual(post.mock.calls[0].arguments[1], [1, 2]);
  });

  test("show-level TV requests keep the available short-circuit", async () => {
    const db = makeDb();
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: { ...media, mediaType: "tv", status: "partial" }, managed: true });
    const post = mock.method(clients, "submitRequest", async () => {});
    assert.equal((await requestMedia(db, "alice", { mediaType: "tv", tmdbId: 123 })).outcome, "available");
    assert.equal(post.mock.callCount(), 0);
  });

  test("seasons on movie requests are rejected before any submission", async () => {
    const db = makeDb();
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: null, managed: false });
    const post = mock.method(clients, "submitRequest", async () => {});
    await assert.rejects(requestMedia(db, "alice", identity, [1]), (error: unknown) => code(error) === "invalid-argument");
    assert.equal(post.mock.callCount(), 0);
  });

  test("season-scoped deletion goes to Sonarr, never Seerr's all-files endpoint", async () => {
    const tv = { mediaType: "tv" as const, tmdbId: 123 };
    const db = makeDb({ items: { mine: { ...tv, userId: "alice", status: "watched", deleted: false } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: { ...media, mediaType: "tv" }, managed: true });
    const seerrDelete = mock.method(clients, "deleteMediaFiles", async () => {});
    const seasonDelete = mock.method(clients, "deleteSeasonFiles", async (tmdbId: number, seasons: number[]) => {
      assert.equal(tmdbId, 123);
      assert.deepEqual(seasons, [1]);
      return 1;
    });
    const scan = mock.method(clients, "triggerSeerrRefresh", async () => {});
    const result = await deleteMedia(db, "alice", { ...tv, purpose: "library", libraryItemId: "mine", removeLibraryItem: false, seasons: [1] });
    assert.equal(result.filesDeleted, true);
    assert.equal(seerrDelete.mock.callCount(), 0);
    assert.equal(seasonDelete.mock.callCount(), 1);
    // Season deletes bypass Seerr, so Seerr's state-refresh jobs are triggered
    // to keep its view of the show up to date.
    assert.equal(scan.mock.callCount(), 1);
  });

  test("a failed Seerr refresh trigger never fails a season deletion", async () => {
    const tv = { mediaType: "tv" as const, tmdbId: 123 };
    const db = makeDb({ items: { mine: { ...tv, userId: "alice", status: "watched", deleted: false } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: { ...media, mediaType: "tv" }, managed: true });
    mock.method(clients, "deleteSeasonFiles", async () => 0);
    mock.method(clients, "triggerSeerrRefresh", async () => {
      throw new Error("Seerr is down.");
    });
    const result = await deleteMedia(db, "alice", { ...tv, purpose: "library", libraryItemId: "mine", removeLibraryItem: false, seasons: [1] });
    assert.equal(result.filesDeleted, true);
    assert.equal(result.error, null);
  });

  test("show-level TV deletion does not trigger a Seerr refresh", async () => {
    const tv = { mediaType: "tv" as const, tmdbId: 123 };
    const db = makeDb({ items: { mine: { ...tv, userId: "alice", status: "watched", deleted: false } } });
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media: { ...media, mediaType: "tv" }, managed: true });
    mock.method(clients, "deleteMediaFiles", async () => {});
    const scan = mock.method(clients, "triggerSeerrRefresh", async () => {});
    const result = await deleteMedia(db, "alice", { ...tv, purpose: "library", libraryItemId: "mine", removeLibraryItem: false });
    assert.equal(result.filesDeleted, true);
    // Seerr performs show-level file deletions itself, so it already knows.
    assert.equal(scan.mock.callCount(), 0);
  });

  test("movie deletions reject seasons before touching either arr", async () => {
    const db = makeDb();
    clients.fetchDetails = async () => ({ title: "Example", year: 2026, media, managed: true });
    const del = mock.method(clients, "deleteMediaFiles", async () => {});
    const seasonDelete = mock.method(clients, "deleteSeasonFiles", async () => 0);
    await assert.rejects(deleteMedia(db, "alice", { ...identity, purpose: "collection", seasons: [1] }), (error: unknown) => code(error) === "invalid-argument");
    await assert.rejects(deleteMedia(db, "alice", { mediaType: "tv", tmdbId: 123, purpose: "collection", seasons: [-1] }), (error: unknown) => code(error) === "invalid-argument");
    assert.equal(del.mock.callCount(), 0);
    assert.equal(seasonDelete.mock.callCount(), 0);
  });
});
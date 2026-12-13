import { beforeEach, describe, expect, test, vi } from "vitest";

// Task 022: the ranking share sync is membership-only — when the owner changes
// a parent ranking, recipient copies follow the MEMBERSHIP (which titles exist)
// but never the ORDER (each copy keeps its own ranking order). These tests pin
// that semantics against the real RankingService so a future change to
// syncRankingToRecipients can't silently turn order-sync on or off.
//
// The fake Firestore below is a minimal in-memory document store: enough of
// firebase/firestore for RankingService.updateRanking → syncRankingToRecipients
// (getDoc/getDocs/query/where/updateDoc/setDoc/Timestamp).

const fs = vi.hoisted(() => {
  type DocData = Record<string, unknown>;
  type Constraint = { field: string; op: string; value: unknown };

  const collections = new Map<string, Map<string, DocData>>();
  let autoIdCounter = 0;

  function collectionOf(name: string): Map<string, DocData> {
    let docs = collections.get(name);
    if (!docs) {
      docs = new Map();
      collections.set(name, docs);
    }
    return docs;
  }

  return {
    collectionOf,
    reset(): void {
      collections.clear();
      autoIdCounter = 0;
    },
    collection: vi.fn(
      (_db: unknown, name: string): { __collection: string } => ({
        __collection: name,
      })
    ),
    doc: vi.fn(
      (
        ...args: Array<{ __collection: string } | unknown>
      ): { __collection: string; __id: string } => {
        // doc(collectionRef) generates a new auto-id document reference.
        if (args.length === 1) {
          const ref = args[0] as { __collection: string };
          autoIdCounter += 1;
          return { __collection: ref.__collection, __id: `auto-${autoIdCounter}` };
        }
        // doc(db, collectionName, documentId)
        return {
          __collection: String(args[1]),
          __id: String(args[2]),
        };
      }
    ),
    getDoc: vi.fn(
      async (ref: {
        __collection: string;
        __id: string;
      }): Promise<{
        exists: () => boolean;
        data: () => DocData | undefined;
        id: string;
      }> => {
        const data = fs.collectionOf(ref.__collection).get(ref.__id);
        return {
          exists: (): boolean => data !== undefined,
          data: (): DocData | undefined => data,
          id: ref.__id,
        };
      }
    ),
    getDocs: vi.fn(
      async (queryObj: {
        __collection: string;
        __constraints: Constraint[];
      }): Promise<{ docs: Array<{ id: string; data: () => DocData }>; empty: boolean }> => {
        const docs = [...fs.collectionOf(queryObj.__collection).entries()]
          .filter(([, data]) =>
            queryObj.__constraints.every((constraint) =>
              Object.is(data[constraint.field], constraint.value)
            )
          )
          .map(([id, data]) => ({ id, data: (): DocData => data }));
        return { docs, empty: docs.length === 0 };
      }
    ),
    setDoc: vi.fn(async (ref: { __collection: string; __id: string }, data: DocData): Promise<void> => {
      fs.collectionOf(ref.__collection).set(ref.__id, { ...data });
    }),
    updateDoc: vi.fn(async (ref: { __collection: string; __id: string }, data: DocData): Promise<void> => {
      const docs = fs.collectionOf(ref.__collection);
      const existing = docs.get(ref.__id) ?? {};
      docs.set(ref.__id, { ...existing, ...data });
    }),
    deleteDoc: vi.fn(async (): Promise<void> => undefined),
    onSnapshot: vi.fn((): (() => void) => (): void => undefined),
    increment: vi.fn((value: number): number => value),
    query: vi.fn(
      (
        collectionRef: { __collection: string },
        ...constraints: Constraint[]
      ): { __collection: string; __constraints: Constraint[] } => ({
        __collection: collectionRef.__collection,
        __constraints: constraints,
      })
    ),
    where: vi.fn(
      (field: string, op: string, value: unknown): Constraint => ({
        field,
        op,
        value,
      })
    ),
    writeBatch: vi.fn((): unknown => ({})),
    Timestamp: {
      fromDate: (date: Date): { toDate: () => Date } => ({
        toDate: (): Date => date,
      }),
    },
  };
});

vi.mock("firebase/firestore", (): object => fs);
vi.mock("../src/config/firebase", (): object => ({ db: {} }));

import { RankingService } from "../src/services/rankingService";
import type { ListItemMetadata } from "../src/state/list";

const RANKINGS = "rankings";

function makeMetadata(tmdbId: number, title: string): ListItemMetadata {
  return {
    tmdbId,
    posterPath: null,
    title,
    mediaType: "movie",
    releaseDate: null,
    genres: [],
  };
}

/** Seeds the fake store with a ranking document. */
function seedRanking(
  id: string,
  overrides: {
    userId: string;
    name: string;
    items: ListItemMetadata[];
    unrankedItems?: ListItemMetadata[];
    parentRankingId?: string;
  }
): void {
  fs.collectionOf(RANKINGS).set(id, {
    userId: overrides.userId,
    name: overrides.name,
    items: overrides.items,
    unrankedItems: overrides.unrankedItems ?? [],
    parentRankingId: overrides.parentRankingId,
    pinned: false,
    deleted: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  });
}

function readRanking(id: string): Record<string, unknown> {
  const data = fs.collectionOf(RANKINGS).get(id);
  if (!data) {
    throw new Error(`ranking ${id} not found in fake store`);
  }
  return data;
}

function tmdbIds(id: string, field: "items" | "unrankedItems"): number[] {
  const data = readRanking(id);
  return (data[field] as ListItemMetadata[]).map((item) => item.tmdbId);
}

const A = makeMetadata(1, "Movie A");
const B = makeMetadata(2, "Movie B");
const C = makeMetadata(3, "Movie C");

beforeEach((): void => {
  fs.reset();
});

describe("ranking share sync (membership-only)", () => {
  test("owner removing a title drops it from the recipient copy", async (): Promise<void> => {
    seedRanking("parent-1", {
      userId: "owner",
      name: "Owner ranking",
      items: [A, B, C],
    });
    seedRanking("copy-1", {
      userId: "recipient",
      name: "Owner ranking",
      items: [C, B, A],
      parentRankingId: "parent-1",
    });

    await RankingService.updateRanking("parent-1", { items: [A, B] });

    // The recipient copy loses C; the remaining order is the RECIPIENT's own.
    expect(tmdbIds("copy-1", "items")).toEqual([B.tmdbId, A.tmdbId]);
  });

  test("owner adding a title lands it in the recipient copy's unranked items", async (): Promise<void> => {
    seedRanking("parent-1", {
      userId: "owner",
      name: "Owner ranking",
      items: [A],
    });
    seedRanking("copy-1", {
      userId: "recipient",
      name: "Owner ranking",
      items: [A],
      parentRankingId: "parent-1",
    });

    await RankingService.updateRanking("parent-1", { items: [A, B] });

    // Membership follows: B appears — but as UNRANKED, never in the recipient's
    // ranked order (order is the recipient's to decide).
    expect(tmdbIds("copy-1", "items")).toEqual([A.tmdbId]);
    expect(tmdbIds("copy-1", "unrankedItems")).toEqual([B.tmdbId]);
  });

  test("owner reordering never changes the recipient copy's order", async (): Promise<void> => {
    seedRanking("parent-1", {
      userId: "owner",
      name: "Owner ranking",
      items: [A, B, C],
    });
    seedRanking("copy-1", {
      userId: "recipient",
      name: "Owner ranking",
      items: [C, A],
      parentRankingId: "parent-1",
    });

    await RankingService.updateRanking("parent-1", { items: [C, B, A] });

    // The owner's new order [C, B, A] must NOT appear on the copy: order never
    // syncs, only membership does.
    expect(tmdbIds("copy-1", "items")).toEqual([C.tmdbId, A.tmdbId]);
  });

  test("updating a recipient copy does not fan out to the parent or other copies", async (): Promise<void> => {
    seedRanking("parent-1", {
      userId: "owner",
      name: "Owner ranking",
      items: [A, B, C],
    });
    seedRanking("copy-1", {
      userId: "recipient-1",
      name: "Owner ranking",
      items: [A],
      parentRankingId: "parent-1",
    });
    seedRanking("copy-2", {
      userId: "recipient-2",
      name: "Owner ranking",
      items: [A],
      parentRankingId: "parent-1",
    });

    fs.updateDoc.mockClear();
    await RankingService.updateRanking("copy-1", { items: [B, A] });

    // The copy's own write lands (and only its own): the parent and the other
    // recipient copy are untouched.
    expect(tmdbIds("copy-1", "items")).toEqual([B.tmdbId, A.tmdbId]);
    expect(tmdbIds("parent-1", "items")).toEqual([A.tmdbId, B.tmdbId, C.tmdbId]);
    expect(tmdbIds("copy-2", "items")).toEqual([A.tmdbId]);
  });
});
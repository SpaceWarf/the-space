import { beforeEach, describe, expect, test, vi } from "vitest";

// Mock firebase/firestore and the firebase config at module level, following
// the pattern in seerrSubscriptions.test.ts. The hoisted object doubles as the
// mock store: `state.docs` feeds getDocs, `batch` captures writeBatch calls.
const firestore = vi.hoisted(() => {
  const state = { docs: [] as unknown[], empty: true };
  const batch = {
    update: vi.fn(),
    commit: vi.fn(async (): Promise<void> => {}),
  };
  return {
    state,
    batch,
    collection: vi.fn((): string => "items"),
    doc: vi.fn((): { id: string } => ({ id: "doc-1" })),
    getDoc: vi.fn(),
    getDocs: vi.fn(async (): Promise<{ docs: unknown[]; empty: boolean }> => ({
      docs: state.docs,
      empty: state.empty,
    })),
    setDoc: vi.fn(async (): Promise<void> => {}),
    updateDoc: vi.fn(async (): Promise<void> => {}),
    deleteDoc: vi.fn(async (): Promise<void> => {}),
    onSnapshot: vi.fn(),
    increment: vi.fn((value: number): number => value),
    query: vi.fn((...args: unknown[]): unknown[] => args),
    where: vi.fn((...args: unknown[]): unknown[] => args),
    writeBatch: vi.fn((): typeof batch => batch),
    Timestamp: {
      fromDate: (date: Date): { toDate: () => Date } => ({
        toDate: (): Date => date,
      }),
    },
  };
});

vi.mock("firebase/firestore", (): object => firestore);
vi.mock("../src/config/firebase", (): object => ({ db: {} }));

import { ItemService } from "../src/services/itemService";
import type { Item } from "../src/state/item";

type ItemWrite = Omit<
  Item,
  "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
>;

describe("watchedAt", () => {
  beforeEach((): void => {
    vi.clearAllMocks();
    firestore.state.docs = [];
    firestore.state.empty = true;
  });

  describe("updateItem transitions", () => {
    test("stamps watchedAt when an item transitions to watched", async (): Promise<void> => {
      firestore.getDoc.mockResolvedValue({
        exists: (): boolean => true,
        data: (): unknown => ({ status: "to_watch", tmdbId: 42, deleted: false }),
      });

      await ItemService.updateItem("item-1", { status: "watched" });

      expect(firestore.updateDoc).toHaveBeenCalledTimes(1);
      const payload = firestore.updateDoc.mock
        .calls[0][1] as Record<string, unknown>;
      expect(payload).toHaveProperty("watchedAt");
    });

    test("keeps the original watchedAt when re-marking an already-watched item", async (): Promise<void> => {
      firestore.getDoc.mockResolvedValue({
        exists: (): boolean => true,
        data: (): unknown => ({ status: "watched", tmdbId: 42, deleted: false }),
      });

      await ItemService.updateItem("item-1", { status: "watched" });

      const payload = firestore.updateDoc.mock
        .calls[0][1] as Record<string, unknown>;
      expect(payload).not.toHaveProperty("watchedAt");
      // No delete-lock churn either: watched -> watched is not a lock transition
      expect(firestore.getDocs).not.toHaveBeenCalled();
    });

    test("clears watchedAt when an item transitions out of watched", async (): Promise<void> => {
      firestore.getDoc.mockResolvedValue({
        exists: (): boolean => true,
        data: (): unknown => ({ status: "watched", tmdbId: 42, deleted: false }),
      });

      await ItemService.updateItem("item-1", { status: "to_watch" });

      expect(firestore.updateDoc).toHaveBeenCalledTimes(1);
      const payload = firestore.updateDoc.mock
        .calls[0][1] as Record<string, unknown>;
      expect(payload).toHaveProperty("watchedAt");
      expect(payload.watchedAt).toBeNull();
    });
  });

  describe("createItem", () => {
    test("stamps watchedAt when an item is created as watched", async (): Promise<void> => {
      const itemData: ItemWrite = {
        tmdbId: 42,
        title: "Test",
        mediaType: "movie",
        status: "watched",
      } as ItemWrite;

      const created = await ItemService.createItem("user-1", itemData);

      expect(created.watchedAt).toBeInstanceOf(Date);
      const payload = firestore.setDoc.mock.calls[0][1] as Record<
        string,
        unknown
      >;
      expect(payload).toHaveProperty("watchedAt");
    });

    test("does not stamp watchedAt when an item is created as to_watch", async (): Promise<void> => {
      const itemData: ItemWrite = {
        tmdbId: 42,
        title: "Test",
        mediaType: "movie",
        status: "to_watch",
      } as ItemWrite;

      const created = await ItemService.createItem("user-1", itemData);

      expect(created).not.toHaveProperty("watchedAt");
      const payload = firestore.setDoc.mock.calls[0][1] as Record<
        string,
        unknown
      >;
      expect(payload).not.toHaveProperty("watchedAt");
    });
  });

  describe("backfillWatchedAt migration", () => {
    test("writes watchedAt = updatedAt for watched items missing it, skips those that have it", async (): Promise<void> => {
      const updatedAt = firestore.Timestamp.fromDate(
        new Date("2026-01-01T00:00:00.000Z")
      );
      firestore.state.docs = [
        {
          data: (): unknown => ({ status: "watched", updatedAt }),
          ref: { id: "missing" },
        },
        {
          data: (): unknown => ({ status: "watched", updatedAt, watchedAt: updatedAt }),
          ref: { id: "has-it" },
        },
      ];

      const count = await ItemService.backfillWatchedAt();

      expect(count).toBe(1);
      expect(firestore.where).toHaveBeenCalledWith("status", "==", "watched");
      expect(firestore.batch.update).toHaveBeenCalledTimes(1);
      expect(firestore.batch.update).toHaveBeenCalledWith(
        { id: "missing" },
        { watchedAt: updatedAt }
      );
      expect(firestore.batch.commit).toHaveBeenCalledTimes(1);
    });

    test("is a no-op once every watched item has watchedAt", async (): Promise<void> => {
      const updatedAt = firestore.Timestamp.fromDate(
        new Date("2026-01-01T00:00:00.000Z")
      );
      firestore.state.docs = [
        {
          data: (): unknown => ({ status: "watched", updatedAt, watchedAt: updatedAt }),
          ref: { id: "a" },
        },
      ];

      const count = await ItemService.backfillWatchedAt();

      expect(count).toBe(0);
      expect(firestore.batch.update).not.toHaveBeenCalled();
      expect(firestore.batch.commit).not.toHaveBeenCalled();
    });
  });
});
import { expect, test, vi } from "vitest";
const firestore = vi.hoisted(() => ({ query: vi.fn((...args: unknown[]): unknown[] => args), where: vi.fn((...args: unknown[]): unknown[] => args), getDocs: vi.fn(async (): Promise<{ docs: unknown[] }> => ({ docs: [] })) }));
vi.mock("firebase/firestore", (): object => ({ ...firestore, collection: (): string => "collection", doc: vi.fn(), getDoc: vi.fn(), deleteDoc: vi.fn(), increment: vi.fn(), onSnapshot: vi.fn(), setDoc: vi.fn(), Timestamp: {}, updateDoc: vi.fn() }));
vi.mock("../src/config/firebase", (): object => ({ db: {} }));
import { FirestoreService } from "../src/services/firestore";
test("library removal cancels only the owner's typed media subscription", async (): Promise<void> => {
  await FirestoreService.deleteImportRequestsByItem(123, "tv", undefined, "alice");
  expect(firestore.where).toHaveBeenCalledWith("userId", "==", "alice");
  expect(firestore.where).toHaveBeenCalledWith("mediaType", "==", "tv");
});

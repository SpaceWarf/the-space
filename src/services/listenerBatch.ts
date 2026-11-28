import {
  collection,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
  type QueryConstraint,
  type DocumentData,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { ErrorHandler } from "../utils/errorHandler";

/** Maximum number of values in a single `whereIn` clause (Firestore limit). */
const WHERE_IN_MAX = 10;

/**
 * Creates a batched `onSnapshot` listener using `whereIn` queries.
 * Firestore's `whereIn` supports up to 10 values; this splits larger sets
 * into multiple queries so the caller still gets one unified callback.
 *
 * @param collectionName - Firestore collection name (e.g. `DbTable.LISTS`)
 * @param ids - Set of document IDs to listen to
 * @param callback - Called with matching documents whenever any batch updates
 * @param extraConstraints - Additional query constraints applied to every batch
 * @returns Unsubscribe function that stops all listeners
 */
export function subscribeToBatchedIds<T extends DocumentData>(
  collectionName: string,
  ids: Set<string>,
  callback: (documents: T[]) => void,
  extraConstraints: QueryConstraint[] = []
): Unsubscribe {
  const idsArray = Array.from(ids);

  if (idsArray.length === 0) {
    callback([]);
    return () => {};
  }

  const batches: string[][] = [];
  for (let i = 0; i < idsArray.length; i += WHERE_IN_MAX) {
    batches.push(idsArray.slice(i, i + WHERE_IN_MAX));
  }

  const activeListeners = new Map<number, Unsubscribe>();
  // Key = docId, Value = doc data
  const docMap = new Map<string, T>();

  const mergeAndCallback = () => {
    callback(Array.from(docMap.values()));
  };

  const startBatch = (batchIndex: number, batchIds: string[]) => {
    const batchConstraints: QueryConstraint[] = [
      where("__name__", "in", batchIds),
      ...extraConstraints,
    ];

    try {
      const batchQuery = query(
        collection(db, collectionName),
        ...batchConstraints
      );

      const unsub = onSnapshot(
        batchQuery,
        (snapshot) => {
          // Clear this batch's previous entries
          for (const id of batchIds) {
            docMap.delete(id);
          }

          // Re-populate from current snapshot
          snapshot.forEach((docSnap) => {
            docMap.set(docSnap.id, {
              ...docSnap.data(),
              id: docSnap.id,
            } as unknown as T);
          });

          mergeAndCallback();
        },
        (error) => {
          ErrorHandler.handle(
            error,
            `Batch Listener (${collectionName}, batch ${batchIndex})`
          );
          // On error, remove this batch's docs so stale data isn't served
          for (const id of batchIds) {
            docMap.delete(id);
          }
          mergeAndCallback();
        }
      );

      activeListeners.set(batchIndex, unsub);
    } catch (error) {
      ErrorHandler.handle(error, `Setup Batch Listener (${collectionName})`);
      mergeAndCallback();
    }
  };

  batches.forEach((batchIds, index) => startBatch(index, batchIds));

  return () => {
    activeListeners.forEach((unsub) => unsub());
    activeListeners.clear();
    docMap.clear();
  };
}

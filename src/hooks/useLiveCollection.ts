import { useEffect, useRef, useState } from "react";

/**
 * Result of {@link useLiveCollection}.
 */
export type LiveCollection<T> = {
  /** The latest snapshot data (empty array until the first snapshot arrives) */
  data: T[];
  /** Whether the first snapshot has arrived (or the user logged out) */
  loaded: boolean;
};

/**
 * A Firestore snapshot subscription: given a user id, delivers snapshots to the
 * callback and returns an unsubscribe function. The optional third argument
 * carries accepted share requests for the collections that merge shared entities
 * (lists/rankings); it is read once at subscribe time, so changing it does not
 * re-subscribe unless the caller also changes the subscription key (see the
 * DataProvider share-merge note).
 */
export type SubscribeToCollection<T> = (
  userId: string,
  onData: (data: T[]) => void,
  acceptedShareRequests?: unknown[]
) => () => void;

/**
 * Factory hook for one live Firestore collection. Owns the listener lifecycle
 * in a single effect: subscribe when a user id appears, unsubscribe when it
 * disappears or the component unmounts, and clear the data on logout. All nine
 * hand-wired `(data, setData, loaded)` + unsubscribe-ref + effect triples in
 * the DataProvider collapse onto this hook.
 *
 * @param subscribe - The Firestore subscribe function for this collection
 * @param userId - The current user id (null/undefined when logged out)
 * @param subscriptionKey - Optional content-derived key; when it changes the
 *   listener is torn down and re-subscribed (used by the lists/rankings
 *   share-merge, where the accepted share request set is a subscription input)
 * @returns The collection's data and loaded flag
 */
export function useLiveCollection<T>(
  subscribe: SubscribeToCollection<T>,
  userId: string | null | undefined,
  subscriptionKey?: string
): LiveCollection<T> {
  const [data, setData] = useState<T[]>([]);
  const [loaded, setLoaded] = useState<boolean>(false);
  // Keeps the latest subscribe function without making it an effect dependency
  // (the FirestoreService methods are stable, but this keeps the hook correct
  // for any caller).
  const subscribeRef = useRef(subscribe);
  subscribeRef.current = subscribe;

  useEffect(() => {
    if (!userId) {
      // Logged out: clear the data and mark unloaded so the next login
      // re-subscribes and re-reports loading.
      setData([]);
      setLoaded(false);
      return;
    }

    const unsubscribe = subscribeRef.current(userId, (next: T[]) => {
      setData(next);
      setLoaded(true);
    });

    return () => {
      unsubscribe();
    };
  }, [userId, subscriptionKey]);

  return { data, loaded };
}

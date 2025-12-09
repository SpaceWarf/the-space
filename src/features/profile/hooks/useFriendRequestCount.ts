import { useContext, useEffect, useState } from "react";
import type { Unsubscribe } from "firebase/firestore";
import { AuthContext } from "../../../contexts/AuthContext";
import { FirestoreService } from "../../../services/firestore";

/**
 * Hook for getting the count of pending friend requests received by the user
 * Uses Firestore real-time snapshots to automatically update when data changes
 */
export function useFriendRequestCount() {
  const { user: firebaseUser } = useContext(AuthContext);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) {
      setCount(0);
      setLoading(false);
      return;
    }

    setLoading(true);

    // Set up real-time listener for pending friend requests
    const unsubscribe: Unsubscribe = FirestoreService.subscribeToFriendRequestCount(
      firebaseUser.uid,
      (newCount: number) => {
        setCount(newCount);
        setLoading(false);
      }
    );

    // Cleanup: unsubscribe when component unmounts or user changes
    return () => {
      unsubscribe();
    };
  }, [firebaseUser]);

  return { count, loading };
}


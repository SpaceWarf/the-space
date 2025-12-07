import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../../contexts/AuthContext";
import { FirestoreService } from "../../../services/firestore";
import type { List } from "../../../state/list";

/**
 * Hook for managing user's lists
 */
export function useLists() {
  const { user } = useContext(AuthContext);
  const [lists, setLists] = useState<List[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetches all lists for the current user
   */
  const fetchLists = async (): Promise<void> => {
    if (!user) {
      setLists([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const userLists = await FirestoreService.getLists(user.uid);
      setLists(userLists);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch lists";
      setError(errorMessage);
      console.error("Error fetching lists:", err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Refreshes the lists
   */
  const refreshLists = async (): Promise<void> => {
    await fetchLists();
  };

  /**
   * Fetches lists when user changes
   */
  useEffect(() => {
    fetchLists();
  }, [user]);

  return {
    lists,
    loading,
    error,
    refreshLists,
  };
}


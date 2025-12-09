import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../../contexts/AuthContext";
import { DataContext } from "../../../contexts/DataContext";
import type { List } from "../../../state/list";

/**
 * Hook for managing user's lists
 * Uses cached data from DataContext if available, otherwise fetches from Firestore
 */
export function useLists() {
  const { user } = useContext(AuthContext);
  const dataContext = useContext(DataContext);
  const { lists: cachedLists, listsLoaded, refreshLists: refreshCachedLists } = dataContext;
  const [lists, setLists] = useState<List[]>(cachedLists);
  const [loading, setLoading] = useState<boolean>(!listsLoaded && user !== null);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetches all lists for the current user if not already cached
   */
  useEffect(() => {
    if (!user) {
      setLists([]);
      setLoading(false);
      return;
    }

    // If lists are already loaded, use cached data
    if (listsLoaded) {
      setLists(cachedLists);
      setLoading(false);
      return;
    }

    // Otherwise, fetch from Firestore and update context
    const fetchLists = async (): Promise<void> => {
      try {
        setLoading(true);
        setError(null);
        await refreshCachedLists();
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to fetch lists";
        setError(errorMessage);
        console.error("Error fetching lists:", err);
        setLoading(false);
      }
    };

    fetchLists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, listsLoaded]);

  /**
   * Sync local state with cached lists when they change
   */
  useEffect(() => {
    setLists(cachedLists);
    if (listsLoaded) {
      setLoading(false);
    }
  }, [cachedLists, listsLoaded]);

  /**
   * Refreshes the lists
   */
  const refreshLists = async (): Promise<void> => {
    if (!user) {
      return;
    }

    try {
      await refreshCachedLists();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to refresh lists";
      setError(errorMessage);
      console.error("Error refreshing lists:", err);
    }
  };

  return {
    lists,
    loading,
    error,
    refreshLists,
  };
}


import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../../contexts/AuthContext";
import { DataContext } from "../../../contexts/DataContext";
import type { Item } from "../../../state/item";

/**
 * Hook for managing library items
 * Uses cached data from DataContext if available, otherwise fetches from Firestore
 */
export function useLibraryItems() {
  const authContext = useContext(AuthContext);
  const { user } = authContext;
  const dataContext = useContext(DataContext);
  const { items: cachedItems, itemsLoaded, refreshItems: refreshCachedItems } = dataContext;
  const [items, setItems] = useState<Item[]>(cachedItems);
  const [loading, setLoading] = useState(!itemsLoaded && user !== null);

  /**
   * Fetches items from Firestore if not already cached
   */
  useEffect(() => {
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }

    // If items are already loaded, use cached data
    if (itemsLoaded) {
      setItems(cachedItems);
      setLoading(false);
      return;
    }

    // Otherwise, fetch from Firestore and update context
    const fetchItems = async () => {
      try {
        setLoading(true);
        await refreshCachedItems();
      } catch (error) {
        console.error("Failed to fetch items:", error);
        setLoading(false);
      }
    };

    fetchItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, itemsLoaded]);

  /**
   * Sync local state with cached items when they change
   */
  useEffect(() => {
    setItems(cachedItems);
    if (itemsLoaded) {
      setLoading(false);
    }
  }, [cachedItems, itemsLoaded]);

  /**
   * Refreshes items from Firestore
   */
  const refreshItems = async () => {
    if (!user) {
      return;
    }

    try {
      await refreshCachedItems();
    } catch (error) {
      console.error("Failed to refresh items:", error);
    }
  };

  return {
    items,
    loading,
    refreshItems,
  };
}


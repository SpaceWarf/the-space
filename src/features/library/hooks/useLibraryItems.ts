import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../../contexts/AuthContext";
import { FirestoreService } from "../../../services/firestore";
import type { Item } from "../../../state/item";

/**
 * Hook for managing library items
 */
export function useLibraryItems() {
  const authContext = useContext(AuthContext);
  const { user } = authContext;
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  /**
   * Fetches items from Firestore
   */
  useEffect(() => {
    if (!user) {
      return;
    }

    const fetchItems = async () => {
      try {
        setLoading(true);
        const userItems = await FirestoreService.getItems(user.uid);
        setItems(userItems);
      } catch (error) {
        console.error("Failed to fetch items:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, [user]);

  /**
   * Refreshes items from Firestore
   */
  const refreshItems = async () => {
    if (!user) {
      return;
    }

    try {
      const updatedItems = await FirestoreService.getItems(user.uid);
      setItems(updatedItems);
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


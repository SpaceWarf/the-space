import { useContext } from "react";
import { DataContext } from "../../../contexts/DataContext";

/**
 * Hook for accessing user's library items from cache
 * Data is always loaded when this hook is called (app waits for all data on initial load)
 * This hook only reads from the cache - no loading logic
 */
export function useLibraryItems() {
  const { items, refreshItems } = useContext(DataContext);

  return {
    items,
    refreshItems,
  };
}


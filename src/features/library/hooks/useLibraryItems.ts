import { useContext } from "react";
import { DataContext } from "../../../contexts/DataContext";

/**
 * Hook for accessing user's library items from cache
 * Items should be loaded proactively when navigating to library-related pages
 * This hook only reads from the cache - no loading logic
 */
export function useLibraryItems() {
  const { items, itemsLoaded, refreshItems } = useContext(DataContext);

  return {
    items,
    loading: !itemsLoaded,
    refreshItems,
  };
}


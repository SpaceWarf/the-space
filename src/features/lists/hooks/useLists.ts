import { useContext } from "react";
import { DataContext } from "../../../contexts/DataContext";

/**
 * Hook for accessing user's lists from cache
 * Lists should be loaded proactively when navigating to list-related pages
 * This hook only reads from the cache - no loading logic
 */
export function useLists() {
  const { lists, listsLoaded, refreshLists } = useContext(DataContext);

  return {
    lists,
    loading: !listsLoaded,
    refreshLists,
  };
}


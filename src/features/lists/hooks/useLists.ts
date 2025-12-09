import { useContext } from "react";
import { DataContext } from "../../../contexts/DataContext";

/**
 * Hook for accessing user's lists from cache
 * Data is always loaded when this hook is called (app waits for all data on initial load)
 * This hook only reads from the cache - no loading logic
 */
export function useLists() {
  const { lists, refreshLists } = useContext(DataContext);

  return {
    lists,
    refreshLists,
  };
}


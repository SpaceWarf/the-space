import { useContext } from "react";
import { DataContext } from "../../../contexts/DataContext";
import type { SavedFilter } from "../../../state/saved-filter";

/**
 * Hook for accessing the user's saved library filter presets from cache
 * Data is always loaded when this hook is called (app waits for all data on initial load)
 * This hook only reads from the cache - no loading logic
 */
export function useSavedFilters(): { savedFilters: SavedFilter[] } {
  const { savedFilters } = useContext(DataContext);

  return {
    savedFilters,
  };
}
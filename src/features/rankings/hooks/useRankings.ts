import { useContext } from "react";
import { DataContext } from "../../../contexts/DataContext";

/**
 * Hook for accessing user's rankings from cache
 * Rankings should be loaded proactively when navigating to ranking-related pages
 * This hook only reads from the cache - no loading logic
 */
export function useRankings() {
  const { rankings, rankingsLoaded, refreshRankings } = useContext(DataContext);

  return {
    rankings,
    loading: !rankingsLoaded,
    refreshRankings,
  };
}


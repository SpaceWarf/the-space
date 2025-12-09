import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../../contexts/AuthContext";
import { DataContext } from "../../../contexts/DataContext";
import type { Ranking } from "../../../state/ranking";

/**
 * Hook for fetching and managing user rankings
 * Uses cached data from DataContext if available, otherwise fetches from Firestore
 */
export function useRankings() {
  const { user } = useContext(AuthContext);
  const dataContext = useContext(DataContext);
  const {
    rankings: cachedRankings,
    rankingsLoaded,
    refreshRankings: refreshCachedRankings,
  } = dataContext;
  const [rankings, setRankings] = useState<Ranking[]>(cachedRankings);
  const [loading, setLoading] = useState<boolean>(!rankingsLoaded && user !== null);

  /**
   * Fetches all rankings for the current user if not already cached
   */
  useEffect(() => {
    if (!user) {
      setRankings([]);
      setLoading(false);
      return;
    }

    // If rankings are already loaded, use cached data
    if (rankingsLoaded) {
      setRankings(cachedRankings);
      setLoading(false);
      return;
    }

    // Otherwise, fetch from Firestore and update context
    const fetchRankings = async () => {
      try {
        setLoading(true);
        await refreshCachedRankings();
      } catch (error) {
        console.error("Error fetching rankings:", error);
        setLoading(false);
      }
    };

    fetchRankings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, rankingsLoaded]);

  /**
   * Sync local state with cached rankings when they change
   */
  useEffect(() => {
    setRankings(cachedRankings);
    if (rankingsLoaded) {
      setLoading(false);
    }
  }, [cachedRankings, rankingsLoaded]);

  /**
   * Refreshes the list of rankings
   */
  const refreshRankings = async () => {
    if (!user) {
      return;
    }

    try {
      await refreshCachedRankings();
    } catch (error) {
      console.error("Error refreshing rankings:", error);
    }
  };

  return { rankings, loading, refreshRankings };
}


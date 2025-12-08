import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../../contexts/AuthContext";
import { FirestoreService } from "../../../services/firestore";
import type { Ranking } from "../../../state/ranking";

/**
 * Hook for fetching and managing user rankings.
 */
export function useRankings() {
  const { user } = useContext(AuthContext);
  const [rankings, setRankings] = useState<Ranking[]>([]);
  const [loading, setLoading] = useState(true);

  /**
   * Fetches all rankings for the current user.
   */
  const fetchRankings = async () => {
    if (!user) {
      setRankings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const fetchedRankings = await FirestoreService.getRankings(user.uid);
      setRankings(fetchedRankings);
    } catch (error) {
      console.error("Error fetching rankings:", error);
      setRankings([]);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Refreshes the list of rankings.
   */
  const refreshRankings = async () => {
    await fetchRankings();
  };

  // Fetch rankings on component mount or user change
  useEffect(() => {
    fetchRankings();
  }, [user]);

  return { rankings, loading, refreshRankings };
}


import { useContext, useMemo } from "react";
import { DataContext } from "../../../contexts/DataContext";

/**
 * Hook for getting the count of pending friend requests received by the user
 * Uses cached friend requests from DataContext (updated in real-time)
 */
export function useFriendRequestCount() {
  const { friendRequests, friendRequestsLoaded } = useContext(DataContext);

  /**
   * Calculates the count of pending friend requests received by the user
   */
  const count = useMemo(() => {
    return friendRequests.filter(
      (req) => req.status === "pending" && req.toUserId !== req.fromUserId
    ).length;
  }, [friendRequests]);

  return {
    count,
    loading: !friendRequestsLoaded,
  };
}


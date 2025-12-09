import { useContext, useEffect, useState } from "react";
import type { Unsubscribe } from "firebase/firestore";
import { Spinner } from "../../../components/spinner/spinner";
import { AuthContext } from "../../../contexts/AuthContext";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import type { FriendRequest } from "../../../state/friend-request";
import type { Friendship } from "../../../state/friendship";
import type { User } from "../../../state/user";
import "../styles/friends-section.scss";

/**
 * Friends section component
 * Displays user's friends and pending friend requests
 */
export function FriendsSection() {
  const { user: firebaseUser } = useContext(AuthContext);
  const { allUsers } = useContext(DataContext);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [pendingRequests, setPendingRequests] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingFriendId, setRemovingFriendId] = useState<string | null>(null);
  const [cancelingRequestId, setCancelingRequestId] = useState<string | null>(
    null
  );
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(
    null
  );

  /**
   * Gets the friend user from a friendship
   */
  const getFriendUser = (friendship: Friendship): User | null => {
    if (!firebaseUser) {
      return null;
    }
    // The friend is the other user in the friendship
    const friendId =
      friendship.userId1 === firebaseUser.uid
        ? friendship.userId2
        : friendship.userId1;
    return allUsers.find((u) => u.id === friendId) || null;
  };

  /**
   * Gets the user from a friend request
   */
  const getUserForRequest = (request: FriendRequest): User | null => {
    if (!firebaseUser) {
      return null;
    }
    // The other user is either the sender or receiver
    const otherUserId =
      request.fromUserId === firebaseUser.uid
        ? request.toUserId
        : request.fromUserId;
    return allUsers.find((u) => u.id === otherUserId) || null;
  };

  /**
   * Checks if a request was sent by the current user
   */
  const isSentRequest = (request: FriendRequest): boolean => {
    if (!firebaseUser) {
      return false;
    }
    return request.fromUserId === firebaseUser.uid;
  };

  /**
   * Handles removing a friend
   */
  const handleRemoveFriend = async (friendship: Friendship) => {
    if (!firebaseUser || removingFriendId) {
      return;
    }

    const friendUser = getFriendUser(friendship);
    if (!friendUser) {
      return;
    }

    if (
      !window.confirm(
        `Are you sure you want to remove ${friendUser.name} as a friend?`
      )
    ) {
      return;
    }

    try {
      setRemovingFriendId(friendship.id);
      setError(null);
      await FirestoreService.removeFriendship(
        friendship.userId1,
        friendship.userId2
      );
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to remove friend";
      setError(errorMessage);
      console.error("Error removing friend:", err);
    } finally {
      setRemovingFriendId(null);
    }
  };

  /**
   * Handles canceling a sent friend request
   */
  const handleCancelRequest = async (request: FriendRequest) => {
    if (!firebaseUser || cancelingRequestId) {
      return;
    }

    try {
      setCancelingRequestId(request.id);
      setError(null);
      await FirestoreService.cancelFriendRequest(request.id);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to cancel friend request";
      setError(errorMessage);
      console.error("Error canceling friend request:", err);
    } finally {
      setCancelingRequestId(null);
    }
  };

  /**
   * Handles accepting a friend request
   */
  const handleAcceptRequest = async (request: FriendRequest) => {
    if (!firebaseUser || processingRequestId) {
      return;
    }

    try {
      setProcessingRequestId(request.id);
      setError(null);
      await FirestoreService.acceptFriendRequest(
        request.id,
        request.fromUserId,
        request.toUserId
      );
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to accept friend request";
      setError(errorMessage);
      console.error("Error accepting friend request:", err);
    } finally {
      setProcessingRequestId(null);
    }
  };

  /**
   * Handles denying a friend request
   */
  const handleDenyRequest = async (request: FriendRequest) => {
    if (!firebaseUser || processingRequestId) {
      return;
    }

    try {
      setProcessingRequestId(request.id);
      setError(null);
      await FirestoreService.denyFriendRequest(
        request.id,
        request.fromUserId,
        request.toUserId
      );
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to deny friend request";
      setError(errorMessage);
      console.error("Error denying friend request:", err);
    } finally {
      setProcessingRequestId(null);
    }
  };

  /**
   * Sets up real-time listeners for friendships and friend requests
   */
  useEffect(() => {
    if (!firebaseUser) {
      setFriendships([]);
      setPendingRequests([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribeFunctions: Unsubscribe[] = [];

    // Set up real-time listener for friendships
    const friendshipsUnsubscribe = FirestoreService.subscribeToFriendships(
      firebaseUser.uid,
      (newFriendships: Friendship[]) => {
        setFriendships(newFriendships);
        setLoading(false);
      }
    );
    unsubscribeFunctions.push(friendshipsUnsubscribe);

    // Set up real-time listener for friend requests
    const requestsUnsubscribe = FirestoreService.subscribeToFriendRequests(
      firebaseUser.uid,
      (allRequests: FriendRequest[]) => {
        // Filter to only pending requests
        const pending = allRequests.filter(
          (req) => req.status === "pending"
        );
        setPendingRequests(pending);
        setLoading(false);
      }
    );
    unsubscribeFunctions.push(requestsUnsubscribe);

    // Cleanup: unsubscribe when component unmounts or user changes
    return () => {
      unsubscribeFunctions.forEach((unsub) => unsub());
    };
  }, [firebaseUser]);

  if (loading) {
    return (
      <div className="friends-section">
        <div className="friends-section__card">
          <h2 className="friends-section__title">Friends</h2>
          <Spinner size="medium" text="Loading friends..." centered />
        </div>
      </div>
    );
  }

  return (
    <div className="friends-section">
      <div className="friends-section__card">
        <h2 className="friends-section__title">Friends</h2>

        {error && (
          <div className="friends-section__error" role="alert">
            <span className="friends-section__error-icon">⚠</span>
            <span className="friends-section__error-text">{error}</span>
          </div>
        )}

        {friendships.length === 0 && pendingRequests.length === 0 ? (
          <div className="friends-section__empty">
            <i className="fas fa-user-friends friends-section__empty-icon" />
            <p className="friends-section__empty-text">No friends yet</p>
            <p className="friends-section__empty-description">
              Add friends using their friend code below
            </p>
          </div>
        ) : (
          <div className="friends-section__content">
            {/* Friends Section */}
            {friendships.length > 0 && (
              <>
                <h3 className="friends-section__subtitle">Friends</h3>
                <div className="friends-section__list">
                  {friendships.map((friendship) => {
                    const friend = getFriendUser(friendship);
                    if (!friend) {
                      return null;
                    }

                    const isRemoving = removingFriendId === friendship.id;

                    return (
                      <div key={friendship.id} className="friends-section__item">
                        <div className="friends-section__item-content">
                          <div className="friends-section__item-avatar">
                            {friend.name
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .toUpperCase()
                              .slice(0, 2)}
                          </div>
                          <div className="friends-section__item-info">
                            <p className="friends-section__item-name">
                              {friend.name}
                            </p>
                            <p className="friends-section__item-code">
                              Code: {friend.code}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="friends-section__remove btn-secondary"
                          onClick={() => handleRemoveFriend(friendship)}
                          disabled={isRemoving}
                          title="Remove friend"
                        >
                          {isRemoving ? (
                            <Spinner size="small" variant="dots" />
                          ) : (
                            <>
                              <i className="fas fa-user-minus" />
                              <span>Remove</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Pending Requests Section */}
            {pendingRequests.length > 0 && (
              <>
                {friendships.length > 0 && (
                  <h3 className="friends-section__subtitle">
                    Pending Requests
                  </h3>
                )}
                <div className="friends-section__list">
                  {pendingRequests.map((request) => {
                    const user = getUserForRequest(request);
                    if (!user) {
                      return null;
                    }

                    const isSent = isSentRequest(request);
                    const isCanceling = cancelingRequestId === request.id;
                    const isProcessing = processingRequestId === request.id;

                    return (
                      <div
                        key={request.id}
                        className="friends-section__item friends-section__item--pending"
                      >
                        <div className="friends-section__item-content">
                          <div className="friends-section__item-avatar">
                            {user.name
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .toUpperCase()
                              .slice(0, 2)}
                          </div>
                          <div className="friends-section__item-info">
                            <p className="friends-section__item-name">
                              {user.name}
                            </p>
                            <p className="friends-section__item-code">
                              Code: {user.code}
                            </p>
                            <p className="friends-section__item-status">
                              {isSent ? "Request sent" : "Request received"}
                            </p>
                          </div>
                        </div>
                        {isSent ? (
                          <button
                            type="button"
                            className="friends-section__cancel btn-secondary"
                            onClick={() => handleCancelRequest(request)}
                            disabled={isCanceling || isProcessing}
                            title="Cancel request"
                          >
                            {isCanceling ? (
                              <Spinner size="small" variant="dots" />
                            ) : (
                              <>
                                <i className="fas fa-times" />
                                <span>Cancel</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="friends-section__request-actions">
                            <button
                              type="button"
                              className="friends-section__accept btn-primary"
                              onClick={() => handleAcceptRequest(request)}
                              disabled={isProcessing}
                              title="Accept request"
                            >
                              {isProcessing ? (
                                <Spinner size="small" variant="dots" />
                              ) : (
                                <>
                                  <i className="fas fa-check" />
                                  <span>Accept</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              className="friends-section__deny btn-secondary"
                              onClick={() => handleDenyRequest(request)}
                              disabled={isProcessing}
                              title="Deny request"
                            >
                              {isProcessing ? (
                                <Spinner size="small" variant="dots" />
                              ) : (
                                <>
                                  <i className="fas fa-times" />
                                  <span>Deny</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}


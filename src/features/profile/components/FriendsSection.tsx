import { useContext, useMemo, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import { FRIEND_REQUEST_STATUS } from "../../../constants";
import { FirestoreService } from "../../../services/firestore";
import type { FriendRequest } from "../../../state/friend-request";
import type { User } from "../../../state/user";
import { UnfriendModal } from "./UnfriendModal";
import "../styles/friends-section.scss";

/**
 * Friends section component
 * Displays user's friends and pending friend requests
 */
export function FriendsSection() {
  const {
    userData,
    allUsers,
    friendRequests,
    friendRequestsLoaded,
  } = useContext(DataContext);
  const [error, setError] = useState<string | null>(null);
  const [removingFriendId, setRemovingFriendId] = useState<string | null>(null);
  const [unfriendModalFriend, setUnfriendModalFriend] = useState<User | null>(null);
  const [unfriendModalFriendship, setUnfriendModalFriendship] = useState<FriendRequest | null>(null);
  const [cancelingRequestId, setCancelingRequestId] = useState<string | null>(
    null
  );
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(
    null
  );

  /**
   * Gets the friend user from an accepted friend request (friendship)
   */
  const getFriendUser = (friendship: FriendRequest): User | null => {
    if (!userData) {
      return null;
    }
    // The friend is the other user in the accepted request
    const friendId =
      friendship.fromUserId === userData.id
        ? friendship.toUserId
        : friendship.fromUserId;
    return allUsers.find((u) => u.id === friendId) || null;
  };

  /**
   * Gets the user from a friend request
   */
  const getUserForRequest = (request: FriendRequest): User | null => {
    if (!userData) {
      return null;
    }
    // The other user is either the sender or receiver
    const otherUserId =
      request.fromUserId === userData.id
        ? request.toUserId
        : request.fromUserId;
    return allUsers.find((u) => u.id === otherUserId) || null;
  };

  /**
   * Checks if a request was sent by the current user
   */
  const isSentRequest = (request: FriendRequest): boolean => {
    if (!userData) {
      return false;
    }
    return request.fromUserId === userData.id;
  };

  /**
   * Handles opening the unfriend modal
   */
  const handleRemoveFriend = (friendship: FriendRequest) => {
    if (!userData) {
      return;
    }

    const friendUser = getFriendUser(friendship);
    if (!friendUser) {
      return;
    }

    setUnfriendModalFriend(friendUser);
    setUnfriendModalFriendship(friendship);
  };

  /**
   * Handles confirming the unfriend action (called by UnfriendModal)
   */
  const handleConfirmUnfriend = async () => {
    if (!userData || !unfriendModalFriendship || removingFriendId) {
      return;
    }

    try {
      setRemovingFriendId(unfriendModalFriendship.id);
      setError(null);
      await FirestoreService.removeFriendship(
        unfriendModalFriendship.fromUserId,
        unfriendModalFriendship.toUserId
      );
      setUnfriendModalFriend(null);
      setUnfriendModalFriendship(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to remove friend";
      setError(errorMessage);
      console.error("Error removing friend:", err);
      throw err; // Re-throw so modal can handle it
    } finally {
      setRemovingFriendId(null);
    }
  };

  /**
   * Handles closing the unfriend modal
   */
  const handleCloseUnfriendModal = () => {
    setUnfriendModalFriend(null);
    setUnfriendModalFriendship(null);
  };

  /**
   * Handles canceling a sent friend request
   */
  const handleCancelRequest = async (request: FriendRequest) => {
    if (!userData || cancelingRequestId) {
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
    if (!userData || processingRequestId) {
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
    if (!userData || processingRequestId) {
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
   * Gets friendships (accepted friend requests) from cached friend requests
   * Only includes requests where the current user is involved
   */
  const friendships = useMemo(() => {
    if (!userData) {
      return [];
    }
    return friendRequests.filter(
      (req) =>
        req.status === FRIEND_REQUEST_STATUS.ACCEPTED &&
        (req.fromUserId === userData.id || req.toUserId === userData.id)
    );
  }, [friendRequests, userData]);

  /**
   * Gets pending friend requests from cached friend requests
   * Only includes requests where the current user is involved
   */
  const pendingRequests = useMemo(() => {
    if (!userData) {
      return [];
    }
    return friendRequests.filter(
      (req) =>
        req.status === FRIEND_REQUEST_STATUS.PENDING &&
        (req.fromUserId === userData.id || req.toUserId === userData.id)
    );
  }, [friendRequests, userData]);

  const loading = !friendRequestsLoaded;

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
              <div className="friends-section__list">
                  {friendships.map((friendship) => {
                    const friend = getFriendUser(friendship);
                    if (!friend) {
                      return null;
                    }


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
                          disabled={removingFriendId !== null}
                          title="Remove friend"
                        >
                          {removingFriendId === friendship.id ? (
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

      {/* Unfriend Modal */}
      {userData && (
        <UnfriendModal
          isOpen={unfriendModalFriend !== null}
          onClose={handleCloseUnfriendModal}
          friend={unfriendModalFriend}
          currentUserId={userData.id}
          onConfirm={handleConfirmUnfriend}
        />
      )}
    </div>
  );
}


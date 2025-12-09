import { useContext, useMemo, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { FRIEND_REQUEST_STATUS } from "../../../constants";
import { UI_CONSTANTS } from "../../../constants/ui";
import { AuthContext } from "../../../contexts/AuthContext";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import type { User } from "../../../state/user";
import "../styles/add-friend-section.scss";

/**
 * Add friend section component
 * Allows users to search for other users by code and send friend requests
 */
export function AddFriendSection() {
  const { user: firebaseUser } = useContext(AuthContext);
  const { userData, allUsers, friendRequests } = useContext(DataContext);
  const [searchCode, setSearchCode] = useState("");
  const [searchedUser, setSearchedUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isSending, setIsSending] = useState(false);

  /**
   * Gets friendship from cached friend requests
   */
  const getFriendship = useMemo(() => {
    if (!searchedUser || !firebaseUser) {
      return null;
    }
    return friendRequests.find(
      (req) =>
        req.status === FRIEND_REQUEST_STATUS.ACCEPTED &&
        !req.deleted &&
        ((req.fromUserId === firebaseUser.uid && req.toUserId === searchedUser.id) ||
          (req.toUserId === firebaseUser.uid && req.fromUserId === searchedUser.id))
    ) || null;
  }, [searchedUser, firebaseUser, friendRequests]);

  /**
   * Gets friend request from cached friend requests
   */
  const friendRequest = useMemo(() => {
    if (!searchedUser || !firebaseUser) {
      return null;
    }
    return friendRequests.find(
      (req) =>
        req.status === FRIEND_REQUEST_STATUS.PENDING &&
        !req.deleted &&
        ((req.fromUserId === firebaseUser.uid && req.toUserId === searchedUser.id) ||
          (req.toUserId === firebaseUser.uid && req.fromUserId === searchedUser.id))
    ) || null;
  }, [searchedUser, firebaseUser, friendRequests]);

  /**
   * Handles searching for a user by code
   */
  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSearchedUser(null);

    if (!searchCode.trim()) {
      setError("Please enter a friend code");
      return;
    }

    if (!firebaseUser) {
      setError("User not authenticated");
      return;
    }

    if (searchCode.trim() === userData?.code) {
      setError("You cannot add yourself as a friend");
      return;
    }

    setIsSearching(true);

    // Search for user in cached allUsers
    const user = allUsers.find(
      (u) => u.code?.toUpperCase() === searchCode.trim().toUpperCase()
    );

    if (!user) {
      setError("User not found with that friend code");
      setIsSearching(false);
      return;
    }

    setSearchedUser(user);
    setIsSearching(false);
  };

  /**
   * Handles sending a friend request
   */
  const handleSendRequest = async () => {
    if (!firebaseUser || !searchedUser || isSending) {
      return;
    }

    setError(null);
    setSuccess(null);
    setIsSending(true);

    try {
      await FirestoreService.createFriendRequest(
        firebaseUser.uid,
        searchedUser.id
      );
      // Clear the search result so the request appears in the friends section
      setSearchedUser(null);
      setSearchCode("");
      setSuccess("Friend request sent successfully");
      // Clear success message after a short delay
      setTimeout(() => {
        setSuccess(null);
      }, UI_CONSTANTS.SUCCESS_MESSAGE_DURATION);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to send friend request";
      setError(errorMessage);
      console.error("Error sending friend request:", err);
    } finally {
      setIsSending(false);
    }
  };

  /**
   * Handles canceling a sent friend request
   */
  const handleCancelRequest = async () => {
    if (!friendRequest || isSending) {
      return;
    }

    setError(null);
    setSuccess(null);
    setIsSending(true);

    try {
      await FirestoreService.cancelFriendRequest(friendRequest.id);
      setSuccess("Friend request canceled");
      // Friend request will be removed from cache via snapshot listener
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to cancel friend request";
      setError(errorMessage);
      console.error("Error canceling friend request:", err);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="add-friend-section">
      <div className="add-friend-section__card">
        <h2 className="add-friend-section__title">Add Friend</h2>
        <p className="add-friend-section__description">
          Enter a user's friend code to send them a friend request
        </p>

        {error && (
          <div className="add-friend-section__error" role="alert">
            <span className="add-friend-section__error-icon">⚠</span>
            <span className="add-friend-section__error-text">{error}</span>
          </div>
        )}

        {success && (
          <div className="add-friend-section__success" role="alert">
            <span className="add-friend-section__success-icon">✓</span>
            <span className="add-friend-section__success-text">{success}</span>
          </div>
        )}

        <form
          className="add-friend-section__form"
          onSubmit={handleSearch}
        >
          <div className="add-friend-section__field">
            <label
              htmlFor="friend-code"
              className="add-friend-section__label"
            >
              Friend Code
            </label>
            <div className="add-friend-section__input-group">
              <input
                id="friend-code"
                type="text"
                className="add-friend-section__input input-primary"
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
                placeholder="Enter friend code"
                disabled={isSearching || isSending}
                maxLength={10}
              />
              <button
                type="submit"
                className="add-friend-section__search btn-primary"
                disabled={isSearching || isSending || !searchCode.trim()}
              >
                {isSearching ? (
                  <Spinner size="small" variant="dots" />
                ) : (
                  <>
                    <i className="fas fa-search" />
                    <span>Search</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {searchedUser && (
          <div className="add-friend-section__result">
            <div className="add-friend-section__user-info">
              <div className="add-friend-section__user-avatar">
                {searchedUser.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2)}
              </div>
              <div className="add-friend-section__user-details">
                <p className="add-friend-section__user-name">
                  {searchedUser.name}
                </p>
                <p className="add-friend-section__user-code">
                  Code: {searchedUser.code}
                </p>
              </div>
            </div>

            {getFriendship ? (
              <div className="add-friend-section__status">
                <i className="fas fa-check-circle" />
                <span>Already friends</span>
              </div>
            ) : friendRequest?.status === FRIEND_REQUEST_STATUS.PENDING ? (
              <div className="add-friend-section__actions">
                <div className="add-friend-section__status">
                  <i className="fas fa-clock" />
                  <span>Friend request pending</span>
                </div>
                <button
                  type="button"
                  className="add-friend-section__cancel btn-secondary"
                  onClick={handleCancelRequest}
                  disabled={isSending}
                >
                  {isSending ? (
                    <Spinner size="small" variant="dots" />
                  ) : (
                    <>
                      <i className="fas fa-times" />
                      <span>Cancel Request</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="add-friend-section__send btn-primary"
                onClick={handleSendRequest}
                disabled={isSending}
              >
                {isSending ? (
                  <Spinner size="small" variant="dots" />
                ) : (
                  <>
                    <i className="fas fa-user-plus" />
                    <span>Send Friend Request</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}


import { useContext, useEffect, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { AuthContext } from "../../../contexts/AuthContext";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import type { FriendRequest } from "../../../state/friend-request";
import type { Friendship } from "../../../state/friendship";
import type { User } from "../../../state/user";
import "../styles/add-friend-section.scss";

/**
 * Add friend section component
 * Allows users to search for other users by code and send friend requests
 */
export function AddFriendSection() {
  const { user: firebaseUser } = useContext(AuthContext);
  const { userData } = useContext(DataContext);
  const [searchCode, setSearchCode] = useState("");
  const [searchedUser, setSearchedUser] = useState<User | null>(null);
  const [friendRequest, setFriendRequest] = useState<FriendRequest | null>(
    null
  );
  const [friendship, setFriendship] = useState<Friendship | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isSending, setIsSending] = useState(false);

  /**
   * Checks friend status when searched user changes
   */
  useEffect(() => {
    const checkFriendStatus = async () => {
      if (!searchedUser || !firebaseUser) {
        setFriendRequest(null);
        setFriendship(null);
        return;
      }

      try {
        // Check if already friends
        const existingFriendship = await FirestoreService.getFriendship(
          firebaseUser.uid,
          searchedUser.id
        );
        setFriendship(existingFriendship);

        // Check for existing friend request
        const existingRequest = await FirestoreService.getFriendRequest(
          firebaseUser.uid,
          searchedUser.id
        );
        setFriendRequest(existingRequest);
      } catch (err) {
        console.error("Error checking friend status:", err);
      }
    };

    checkFriendStatus();
  }, [searchedUser, firebaseUser]);

  /**
   * Handles searching for a user by code
   */
  const handleSearch = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSearchedUser(null);
    setFriendRequest(null);
    setFriendship(null);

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

    try {
      const user = await FirestoreService.getUserByCode(searchCode.trim());
      if (!user) {
        setError("User not found with that friend code");
        return;
      }

      setSearchedUser(user);

      // Check friend status
      const existingFriendship = await FirestoreService.getFriendship(
        firebaseUser.uid,
        user.id
      );
      setFriendship(existingFriendship);

      const existingRequest = await FirestoreService.getFriendRequest(
        firebaseUser.uid,
        user.id
      );
      setFriendRequest(existingRequest);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to search for user";
      setError(errorMessage);
      console.error("Error searching for user:", err);
    } finally {
      setIsSearching(false);
    }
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
      setFriendRequest(null);
      setFriendship(null);
      setSearchCode("");
      setSuccess("Friend request sent successfully");
      // Clear success message after a short delay
      setTimeout(() => {
        setSuccess(null);
      }, 2000);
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
      setFriendRequest(null);
      setSuccess("Friend request canceled");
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

            {friendship ? (
              <div className="add-friend-section__status">
                <i className="fas fa-check-circle" />
                <span>Already friends</span>
              </div>
            ) : friendRequest?.status === "pending" ? (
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


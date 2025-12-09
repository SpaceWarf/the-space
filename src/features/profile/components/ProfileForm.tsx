import { useContext, useEffect, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { AuthContext } from "../../../contexts/AuthContext";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import { AddFriendSection } from "./AddFriendSection";
import { FriendsSection } from "./FriendsSection";
import "../styles/profile.scss";

/**
 * Profile form component
 * Displays user information and allows editing username
 */
export function ProfileForm() {
  const authContext = useContext(AuthContext);
  const { user: firebaseUser } = authContext;
  const dataContext = useContext(DataContext);
  const { userData, refreshUserData } = dataContext;
  const [username, setUsername] = useState(userData?.name || "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  /**
   * Syncs username state when userData changes
   */
  useEffect(() => {
    if (userData?.name) {
      setUsername(userData.name);
    }
  }, [userData]);

  /**
   * Handles form submission to update username
   */
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!firebaseUser || !userData) {
      setError("User data not available");
      return;
    }

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError("Username cannot be empty");
      return;
    }

    if (trimmedUsername === userData.name) {
      setSuccess("No changes to save");
      return;
    }

    setIsSubmitting(true);

    try {
      await FirestoreService.setUser(firebaseUser.uid, {
        name: trimmedUsername,
      });
      await refreshUserData();
      setSuccess("Username updated successfully");
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to update username. Please try again.";
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Handles cancel action
   */
  const handleCancel = () => {
    setUsername(userData?.name || "");
    setError(null);
    setSuccess(null);
  };

  /**
   * Handles copying friend code to clipboard
   */
  const handleCopyCode = async () => {
    if (!userData?.code) {
      return;
    }

    try {
      await navigator.clipboard.writeText(userData.code);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (err) {
      console.error("Failed to copy code to clipboard:", err);
      setError("Failed to copy code to clipboard");
    }
  };

  if (!userData || !firebaseUser) {
    return (
      <div className="profile-form">
        <Spinner size="large" text="Loading..." centered />
      </div>
    );
  }

  const hasChanges = username.trim() !== userData.name;

  return (
    <div className="profile-form">
      <div className="profile-form__container">
        <div className="profile-form__grid">
          <div className="profile-form__card">
          <h2 className="profile-form__title">Profile</h2>

          {error && (
            <div className="profile-form__error" role="alert">
              <span className="profile-form__error-icon">⚠</span>
              <span className="profile-form__error-text">{error}</span>
            </div>
          )}

          {success && (
            <div className="profile-form__success" role="alert">
              <span className="profile-form__success-icon">✓</span>
              <span className="profile-form__success-text">{success}</span>
            </div>
          )}

          <form className="profile-form__form" onSubmit={handleSubmit}>
            {/* Email Display (Read-only) */}
            <div className="profile-form__field">
              <label className="profile-form__label">Email Address</label>
              <div className="profile-form__readonly-value">
                {firebaseUser.email || "Not available"}
              </div>
            </div>

            {/* Username (Editable) */}
            <div className="profile-form__field">
              <label htmlFor="username" className="profile-form__label">
                Username
              </label>
              <input
                id="username"
                type="text"
                className="profile-form__input input-primary"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                required
                autoComplete="username"
                disabled={isSubmitting}
                minLength={1}
                maxLength={50}
              />
            </div>

            {/* Friend Code Display (Read-only) */}
            <div className="profile-form__field">
              <label className="profile-form__label">Friend Code</label>
              <div className="profile-form__code-display">
                <div className="profile-form__code-value">{userData.code}</div>
                <button
                  type="button"
                  className="profile-form__copy"
                  onClick={handleCopyCode}
                  title={copied ? "Copied!" : "Copy friend code"}
                >
                  <i className={copied ? "fas fa-check" : "fas fa-copy"} />
                </button>
              </div>
              <p className="profile-form__code-description">
                Share this code with others so they can add you as a friend
              </p>
            </div>

            {/* Action Buttons */}
            <div className="profile-form__actions">
              {hasChanges && (
                <button
                  type="button"
                  className="profile-form__cancel btn-secondary"
                  onClick={handleCancel}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="profile-form__submit btn-primary"
                disabled={isSubmitting || !hasChanges}
              >
                {isSubmitting ? (
                  <span className="profile-form__submit-content">
                    <Spinner
                      size="small"
                      variant="dots"
                      className="profile-form__spinner"
                    />
                    <span>Saving...</span>
                  </span>
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
          </form>
          </div>
          <div className="profile-form__sidebar">
            <FriendsSection />
            <AddFriendSection />
          </div>
        </div>
      </div>
    </div>
  );
}


import { useContext, useEffect, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { UI_CONSTANTS } from "../../../constants/ui";
import { AuthContext } from "../../../contexts/AuthContext";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/profile.scss";

/**
 * Profile info component
 * Displays and allows editing of user profile information
 */
export function ProfileInfo() {
  const {
    userData,
    loading: dataLoading,
    refreshAllUsers,
  } = useContext(DataContext);
  const { user: firebaseUser } = useContext(AuthContext);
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

    if (!userData) {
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
      await FirestoreService.setUser(userData.id, {
        name: trimmedUsername,
      });
      await refreshAllUsers();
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
      }, UI_CONSTANTS.SUCCESS_MESSAGE_DURATION);
    } catch (err) {
      ErrorHandler.handle(err, "Copy Friend Code");
      setError("Failed to copy code to clipboard");
    }
  };

  if (dataLoading || !userData) {
    return (
      <div className="profile-info">
        <Spinner size="large" text="Loading..." centered />
      </div>
    );
  }

  const hasChanges = username.trim() !== userData.name;

  return (
    <div className="profile-info">
      <div className="profile-info__card">
        <h2 className="profile-info__title">Profile</h2>

        {error && (
          <div className="profile-info__error" role="alert">
            <span className="profile-info__error-icon">⚠</span>
            <span className="profile-info__error-text">{error}</span>
          </div>
        )}

        {success && (
          <div className="profile-info__success" role="alert">
            <span className="profile-info__success-icon">✓</span>
            <span className="profile-info__success-text">{success}</span>
          </div>
        )}

        <form className="profile-info__form" onSubmit={handleSubmit}>
          {/* Email Display (Read-only) */}
          <div className="profile-info__field">
            <label className="profile-info__label">Email Address</label>
            <div className="profile-info__readonly-value">
              {firebaseUser?.email || "Not available"}
            </div>
          </div>

          {/* Username (Editable) */}
          <div className="profile-info__field">
            <label htmlFor="username" className="profile-info__label">
              Username
            </label>
            <input
              id="username"
              type="text"
              className="profile-info__input input-primary"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              required
              autoComplete="username"
              disabled={isSubmitting}
              minLength={1}
              maxLength={50}
              aria-required="true"
              aria-describedby="username-description"
            />
            <p
              id="username-description"
              className="profile-info__input-description"
            >
              Username must be between 1 and 50 characters
            </p>
          </div>

          {/* Friend Code Display (Read-only) */}
          <div className="profile-info__field">
            <label className="profile-info__label">Friend Code</label>
            <div className="profile-info__code-display">
              <div className="profile-info__code-value">{userData.code}</div>
              <button
                type="button"
                className="profile-info__copy"
                onClick={handleCopyCode}
                aria-label={copied ? "Copied!" : "Copy friend code"}
                title={copied ? "Copied!" : "Copy friend code"}
              >
                <i
                  className={copied ? "fas fa-check" : "fas fa-copy"}
                  aria-hidden="true"
                />
              </button>
            </div>
            <p className="profile-info__code-description">
              Share this code so others can add you as a friend
            </p>
          </div>

          {/* Action Buttons */}
          <div className="profile-info__actions">
            {hasChanges && (
              <button
                type="button"
                className="profile-info__cancel btn-secondary"
                onClick={handleCancel}
                disabled={isSubmitting}
                aria-label="Cancel changes"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="profile-info__submit btn-primary"
              disabled={isSubmitting || !hasChanges}
              aria-label="Save profile changes"
            >
              {isSubmitting ? (
                <span className="profile-info__submit-content">
                  <Spinner
                    size="small"
                    variant="dots"
                    className="profile-info__spinner"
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
    </div>
  );
}

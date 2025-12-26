import { useContext, useMemo, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { AuthContext } from "../../../contexts/AuthContext";
import "../styles/password-change-section.scss";

/**
 * Password change section component
 * Allows users to change their password
 */
export function PasswordChangeSection() {
  const { updatePassword } = useContext(AuthContext);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  /**
   * Handles password change form submission
   */
  const handlePasswordChange = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Validation
    if (!currentPassword.trim()) {
      setError("Current password is required");
      return;
    }

    if (!newPassword.trim()) {
      setError("New password is required");
      return;
    }

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }

    if (currentPassword === newPassword) {
      setError("New password must be different from current password");
      return;
    }

    setIsChangingPassword(true);

    try {
      await updatePassword(currentPassword, newPassword);
      setSuccess("Password changed successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to change password. Please try again.";
      setError(errorMessage);
    } finally {
      setIsChangingPassword(false);
    }
  };

  /**
   * Handles canceling password change
   */
  const handleCancel = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
    setSuccess(null);
  };

  /**
   * Checks if the form is valid for submission
   */
  const isFormValid = useMemo(() => {
    return (
      currentPassword.trim().length > 0 &&
      newPassword.trim().length >= 6 &&
      confirmPassword.trim().length >= 6 &&
      newPassword === confirmPassword &&
      currentPassword !== newPassword
    );
  }, [currentPassword, newPassword, confirmPassword]);

  /**
   * Checks if there are any changes to cancel
   */
  const hasChanges = useMemo(() => {
    return (
      currentPassword.trim().length > 0 ||
      newPassword.trim().length > 0 ||
      confirmPassword.trim().length > 0
    );
  }, [currentPassword, newPassword, confirmPassword]);

  return (
    <div className="password-change-section">
      <div className="password-change-section__card">
        <h2 className="password-change-section__title">Change Password</h2>

        <form
          className="password-change-section__form"
          onSubmit={handlePasswordChange}
        >
            {error && (
              <div className="password-change-section__error" role="alert">
                <span className="password-change-section__error-icon">⚠</span>
                <span className="password-change-section__error-text">
                  {error}
                </span>
              </div>
            )}

            {success && (
              <div className="password-change-section__success" role="alert">
                <span className="password-change-section__success-icon">
                  ✓
                </span>
                <span className="password-change-section__success-text">
                  {success}
                </span>
              </div>
            )}

            <div className="password-change-section__field">
              <label
                htmlFor="current-password"
                className="password-change-section__label"
              >
                Current Password
              </label>
              <input
                id="current-password"
                type="password"
                className="password-change-section__input input-primary"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current password"
                required
                autoComplete="current-password"
                disabled={isChangingPassword}
                aria-required="true"
              />
            </div>

            <div className="password-change-section__field">
              <label
                htmlFor="new-password"
                className="password-change-section__label"
              >
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                className="password-change-section__input input-primary"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter your new password"
                required
                autoComplete="new-password"
                disabled={isChangingPassword}
                minLength={6}
                aria-required="true"
                aria-describedby="new-password-description"
              />
              <p id="new-password-description" className="password-change-section__input-description">
                Password must be at least 6 characters
              </p>
            </div>

            <div className="password-change-section__field">
              <label
                htmlFor="confirm-password"
                className="password-change-section__label"
              >
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                type="password"
                className="password-change-section__input input-primary"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your new password"
                required
                autoComplete="new-password"
                disabled={isChangingPassword}
                minLength={6}
                aria-required="true"
              />
            </div>

            <div className="password-change-section__actions">
              <button
                type="button"
                className="password-change-section__cancel btn-secondary"
                onClick={handleCancel}
                disabled={isChangingPassword || !hasChanges}
                aria-label="Cancel password change"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="password-change-section__submit btn-primary"
                disabled={isChangingPassword || !isFormValid}
                aria-label="Change password"
              >
                {isChangingPassword ? (
                  <span className="password-change-section__submit-content">
                    <Spinner
                      size="small"
                      variant="dots"
                      className="password-change-section__spinner"
                    />
                    <span>Changing...</span>
                  </span>
                ) : (
                  "Change Password"
                )}
              </button>
            </div>
          </form>
      </div>
    </div>
  );
}


import { useContext, useEffect, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import { LetterboxdService } from "../../../services/letterboxd";
import "../styles/letterboxd-integration-section.scss";

/**
 * Letterboxd integration card.
 *
 * Lets the user connect their Letterboxd account by storing their username on
 * their user document. The username powers Discover personalization. A "Verify"
 * action confirms the public RSS feed is readable before saving, and reports
 * how many rated films were found.
 */
export function LetterboxdIntegrationSection() {
  const { userData, loading: dataLoading, refreshAllUsers } =
    useContext(DataContext);

  const [username, setUsername] = useState<string>(
    userData?.letterboxdUsername || ""
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isRemoving, setIsRemoving] = useState<boolean>(false);

  /**
   * Syncs local input state when the persisted username changes.
   */
  useEffect(() => {
    setUsername(userData?.letterboxdUsername || "");
  }, [userData]);

  const savedUsername: string = userData?.letterboxdUsername || "";
  const trimmedUsername: string = username.trim();
  const isConnected: boolean = savedUsername.length > 0;
  const hasChanges: boolean = trimmedUsername !== savedUsername;
  const isBusy: boolean = isSaving || isVerifying || isRemoving;

  /**
   * Verifies the entered username against the public Letterboxd RSS feed.
   */
  const handleVerify = async (): Promise<void> => {
    setError(null);
    setSuccess(null);

    if (!trimmedUsername) {
      setError("Enter a Letterboxd username to verify");
      return;
    }

    setIsVerifying(true);

    try {
      const result = await LetterboxdService.verifyUsername(trimmedUsername);
      if (result.ratedCount === 0) {
        setSuccess(
          "Feed found, but no rated films were detected in the latest entries"
        );
        return;
      }
      setSuccess(`Verified - found ${result.ratedCount} rated films`);
    } catch {
      setError(
        "Could not read that Letterboxd feed. Check the username is correct and the profile is public."
      );
    } finally {
      setIsVerifying(false);
    }
  };

  /**
   * Persists the entered username (or clears it) to the user document.
   * @param event - The form submit event
   */
  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!userData) {
      setError("User data not available");
      return;
    }

    if (!hasChanges) {
      setSuccess("No changes to save");
      return;
    }

    setIsSaving(true);

    try {
      await FirestoreService.setUser(userData.id, {
        letterboxdUsername: trimmedUsername,
      });
      await refreshAllUsers();
      setSuccess(
        trimmedUsername
          ? "Letterboxd account connected"
          : "Letterboxd account disconnected"
      );
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to save Letterboxd username. Please try again.";
      setError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * Resets the input back to the persisted value.
   */
  const handleCancel = (): void => {
    setUsername(savedUsername);
    setError(null);
    setSuccess(null);
  };

  /**
   * Removes the saved Letterboxd username, disconnecting the integration.
   */
  const handleRemove = async (): Promise<void> => {
    setError(null);
    setSuccess(null);

    if (!userData) {
      setError("User data not available");
      return;
    }

    setIsRemoving(true);

    try {
      await FirestoreService.setUser(userData.id, {
        letterboxdUsername: "",
      });
      await refreshAllUsers();
      setUsername("");
      setSuccess("Letterboxd account disconnected");
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to disconnect Letterboxd. Please try again.";
      setError(errorMessage);
    } finally {
      setIsRemoving(false);
    }
  };

  if (dataLoading || !userData) {
    return (
      <div className="letterboxd-integration">
        <div className="letterboxd-integration__card">
          <Spinner size="large" text="Loading..." centered />
        </div>
      </div>
    );
  }

  return (
    <div className="letterboxd-integration">
      <div className="letterboxd-integration__card">
        <div className="letterboxd-integration__header">
          <span
            className="letterboxd-integration__logo"
            aria-hidden="true"
          >
            <span className="letterboxd-integration__dot letterboxd-integration__dot--orange" />
            <span className="letterboxd-integration__dot letterboxd-integration__dot--green" />
            <span className="letterboxd-integration__dot letterboxd-integration__dot--blue" />
          </span>
          <div className="letterboxd-integration__heading">
            <h2 className="letterboxd-integration__title">Letterboxd</h2>
            <span
              className={`letterboxd-integration__status ${
                isConnected
                  ? "letterboxd-integration__status--connected"
                  : "letterboxd-integration__status--disconnected"
              }`}
            >
              <span className="letterboxd-integration__status-dot" />
              {isConnected ? "Connected" : "Not connected"}
            </span>
          </div>
        </div>

        <p className="letterboxd-integration__description">
          Connect your Letterboxd account to personalize Discover with your
          ratings. Your profile must be public.
        </p>

        {error && (
          <div className="letterboxd-integration__error" role="alert">
            <span className="letterboxd-integration__error-icon">⚠</span>
            <span className="letterboxd-integration__error-text">{error}</span>
          </div>
        )}

        {success && (
          <div className="letterboxd-integration__success" role="alert">
            <span className="letterboxd-integration__success-icon">✓</span>
            <span className="letterboxd-integration__success-text">
              {success}
            </span>
          </div>
        )}

        <form
          className="letterboxd-integration__form"
          onSubmit={handleSubmit}
        >
          <div className="letterboxd-integration__field">
            <label
              htmlFor="letterboxd-username"
              className="letterboxd-integration__label"
            >
              Letterboxd Username
            </label>
            <input
              id="letterboxd-username"
              type="text"
              className="letterboxd-integration__input input-primary"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="e.g. davidfincher"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={isBusy}
              maxLength={50}
              aria-describedby="letterboxd-username-description"
            />
            <p
              id="letterboxd-username-description"
              className="letterboxd-integration__input-description"
            >
              Found in your profile URL: letterboxd.com/
              <strong>username</strong>/
            </p>
          </div>

          <div className="letterboxd-integration__actions">
            {isConnected && (
              <button
                type="button"
                className="letterboxd-integration__remove btn-secondary"
                onClick={handleRemove}
                disabled={isBusy}
                aria-label="Disconnect Letterboxd account"
              >
                {isRemoving ? (
                  <span className="letterboxd-integration__button-content">
                    <Spinner
                      size="small"
                      variant="dots"
                      className="letterboxd-integration__spinner"
                    />
                    <span>Removing...</span>
                  </span>
                ) : (
                  "Disconnect"
                )}
              </button>
            )}
            {hasChanges && (
              <button
                type="button"
                className="letterboxd-integration__cancel btn-secondary"
                onClick={handleCancel}
                disabled={isBusy}
                aria-label="Cancel changes"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              className="letterboxd-integration__verify btn-secondary"
              onClick={handleVerify}
              disabled={isBusy || !trimmedUsername}
              aria-label="Verify Letterboxd username"
            >
              {isVerifying ? (
                <span className="letterboxd-integration__button-content">
                  <Spinner
                    size="small"
                    variant="dots"
                    className="letterboxd-integration__spinner"
                  />
                  <span>Verifying...</span>
                </span>
              ) : (
                "Verify"
              )}
            </button>
            <button
              type="submit"
              className="letterboxd-integration__submit btn-primary"
              disabled={isBusy || !hasChanges}
              aria-label="Save Letterboxd username"
            >
              {isSaving ? (
                <span className="letterboxd-integration__button-content">
                  <Spinner
                    size="small"
                    variant="dots"
                    className="letterboxd-integration__spinner"
                  />
                  <span>Saving...</span>
                </span>
              ) : (
                "Save"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

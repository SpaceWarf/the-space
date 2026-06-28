import { useContext, useEffect, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import { LetterboxdService } from "../../../services/letterboxd";
import "../styles/letterboxd-integration-section.scss";

/**
 * Selectable positive-rating threshold options (half-star steps from 0.5 to 5).
 */
const THRESHOLD_OPTIONS: number[] =
  LetterboxdService.getPositiveRatingThresholdOptions();

/**
 * Letterboxd integration card.
 *
 * Lets the user connect their Letterboxd account by storing their username on
 * their user document, and configure the minimum star rating used to seed
 * Discover recommendations. The username powers Discover personalization.
 */
export function LetterboxdIntegrationSection() {
  const { userData, loading: dataLoading, refreshAllUsers } =
    useContext(DataContext);

  const savedThreshold: number = LetterboxdService.normalizePositiveRatingThreshold(
    userData?.letterboxdPositiveRatingThreshold
  );

  const [username, setUsername] = useState<string>(
    userData?.letterboxdUsername || ""
  );
  const [threshold, setThreshold] = useState<number>(savedThreshold);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isRemoving, setIsRemoving] = useState<boolean>(false);

  /**
   * Syncs local input state when the persisted settings change.
   */
  useEffect(() => {
    setUsername(userData?.letterboxdUsername || "");
    setThreshold(
      LetterboxdService.normalizePositiveRatingThreshold(
        userData?.letterboxdPositiveRatingThreshold
      )
    );
  }, [userData]);

  const savedUsername: string = userData?.letterboxdUsername || "";
  const trimmedUsername: string = username.trim();
  const isConnected: boolean = savedUsername.length > 0;
  const hasChanges: boolean =
    trimmedUsername !== savedUsername || threshold !== savedThreshold;
  const isBusy: boolean = isSaving || isRemoving;

  /**
   * Handles selection of a new positive-rating threshold.
   * @param event - The select change event
   */
  const handleThresholdChange = (
    event: React.ChangeEvent<HTMLSelectElement>
  ): void => {
    setError(null);
    setSuccess(null);
    setThreshold(
      LetterboxdService.normalizePositiveRatingThreshold(
        Number.parseFloat(event.target.value)
      )
    );
  };

  /**
   * Persists the entered username (or clears it) and the recommendation
   * threshold to the user document.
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
        letterboxdPositiveRatingThreshold: threshold,
      });
      await refreshAllUsers();
      const wasDisconnected = !trimmedUsername && isConnected;
      setSuccess(
        wasDisconnected
          ? "Letterboxd account disconnected"
          : "Letterboxd settings saved"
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
   * Resets the inputs back to the persisted values.
   */
  const handleCancel = (): void => {
    setUsername(savedUsername);
    setThreshold(savedThreshold);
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

          {isConnected && (
            <div className="letterboxd-integration__field">
              <label
                htmlFor="letterboxd-threshold"
                className="letterboxd-integration__label"
              >
                Positive Rating Threshold
              </label>
              <select
                id="letterboxd-threshold"
                className="letterboxd-integration__input input-primary"
                value={threshold}
                onChange={handleThresholdChange}
                disabled={isBusy}
                aria-describedby="letterboxd-threshold-description"
              >
                {THRESHOLD_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {`${option.toFixed(1)} ★ and above`}
                  </option>
                ))}
              </select>
              <p
                id="letterboxd-threshold-description"
                className="letterboxd-integration__input-description"
              >
                Only films you rated at or above this many stars are used to
                seed your Discover recommendations.
              </p>
            </div>
          )}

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

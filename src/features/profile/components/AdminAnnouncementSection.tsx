import { useEffect, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { useToast } from "../../../hooks/useToast";
import { FirestoreService } from "../../../services/firestore";
import type { Announcement } from "../../../state/announcement";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/admin-announcement-section.scss";

/**
 * Admin announcement section component
 * Allows admins to set and clear announcements
 */
export function AdminAnnouncementSection() {
  const toast = useToast();
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [message, setMessage] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [clearing, setClearing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Loads the active announcement
   */
  useEffect(() => {
    const loadAnnouncement = async () => {
      try {
        setLoading(true);
        setError(null);
        const activeAnnouncement = await FirestoreService.getActiveAnnouncement();
        setAnnouncement(activeAnnouncement);
        if (activeAnnouncement) {
          setMessage(activeAnnouncement.message);
        }
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Failed to load announcement";
        setError(errorMessage);
        ErrorHandler.handle(err, "Load Announcement");
      } finally {
        setLoading(false);
      }
    };

    loadAnnouncement();
  }, []);

  /**
   * Handles setting/updating the announcement
   */
  const handleSetAnnouncement = async () => {
    if (!message.trim() || saving) {
      return;
    }

    try {
      setSaving(true);
      setError(null);
      await FirestoreService.setAnnouncement(message.trim());
      const updatedAnnouncement = await FirestoreService.getActiveAnnouncement();
      setAnnouncement(updatedAnnouncement);
      toast("Announcement set successfully", "success");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to set announcement";
      setError(errorMessage);
      ErrorHandler.handle(err, "Set Announcement");
      toast(errorMessage, "error");
    } finally {
      setSaving(false);
    }
  };

  /**
   * Handles clearing the announcement
   */
  const handleClearAnnouncement = async () => {
    if (clearing || !announcement) {
      return;
    }

    try {
      setClearing(true);
      setError(null);
      await FirestoreService.clearAnnouncement();
      setAnnouncement(null);
      setMessage("");
      toast("Announcement cleared successfully", "success");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to clear announcement";
      setError(errorMessage);
      ErrorHandler.handle(err, "Clear Announcement");
      toast(errorMessage, "error");
    } finally {
      setClearing(false);
    }
  };

  if (loading) {
    return (
      <div className="admin-announcement-section">
        <div className="admin-announcement-section__card">
          <h2 className="admin-announcement-section__title">
            Manage Announcement
          </h2>
          <Spinner size="medium" text="Loading..." centered />
        </div>
      </div>
    );
  }

  return (
    <div className="admin-announcement-section">
      <div className="admin-announcement-section__card">
        <h2 className="admin-announcement-section__title">
          Manage Announcement
        </h2>

        {error && (
          <div className="admin-announcement-section__error" role="alert" aria-live="polite">
            <i className="fas fa-exclamation-triangle admin-announcement-section__error-icon" aria-hidden="true" />
            <span className="admin-announcement-section__error-text">
              {error}
            </span>
          </div>
        )}

        {announcement && (
          <div className="admin-announcement-section__current">
            <div className="admin-announcement-section__current-label">
              Current Announcement:
            </div>
            <div className="admin-announcement-section__current-message">
              {announcement.message}
            </div>
          </div>
        )}

        <div className="admin-announcement-section__form">
          <label
            htmlFor="announcement-message"
            className="admin-announcement-section__label"
          >
            Announcement Message
          </label>
          <textarea
            id="announcement-message"
            className="admin-announcement-section__textarea input-primary"
            placeholder="Enter announcement message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            aria-label="Announcement message"
          />
        </div>

        <div className="admin-announcement-section__actions">
          <button
            type="button"
            className="admin-announcement-section__set-btn btn-primary"
            onClick={handleSetAnnouncement}
            disabled={saving || !message.trim()}
            title="Set announcement"
          >
            {saving ? (
              <>
                <Spinner size="small" variant="dots" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <i className="fas fa-save" />
                <span>Set Announcement</span>
              </>
            )}
          </button>
          {announcement && (
            <button
              type="button"
              className="admin-announcement-section__clear-btn btn-danger"
              onClick={handleClearAnnouncement}
              disabled={clearing}
              title="Clear announcement"
            >
              {clearing ? (
                <>
                  <Spinner size="small" variant="dots" />
                  <span>Clearing...</span>
                </>
              ) : (
                <>
                  <i className="fas fa-times" aria-hidden="true" />
                  <span>Clear Announcement</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}


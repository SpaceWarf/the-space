import { useContext, useEffect, useState } from "react";
import { DataContext } from "../../contexts/DataContext";
import { FirestoreService } from "../../services/firestore";
import type { Announcement } from "../../state/announcement";
import "./announcement-banner.scss";

/**
 * Announcement banner component
 * Displays an active announcement below the header
 * Uses a Firestore snapshot listener for real-time updates
 */
export function AnnouncementBanner() {
  const { userData } = useContext(DataContext);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);

  /**
   * Sets up a real-time listener for the active announcement
   */
  useEffect(() => {
    if (!userData) {
      setAnnouncement(null);
      return;
    }

    const unsubscribe = FirestoreService.subscribeToAnnouncement(
      (announcement) => {
        setAnnouncement(announcement);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [userData]);

  if (!announcement || !userData) {
    return null;
  }

  return (
    <div className="announcement-banner" role="banner" aria-live="polite">
      <div className="announcement-banner__container">
        <div className="announcement-banner__content">
          <i className="fas fa-bullhorn announcement-banner__icon" />
          <p className="announcement-banner__message">{announcement.message}</p>
        </div>
      </div>
    </div>
  );
}


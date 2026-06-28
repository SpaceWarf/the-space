import "../styles/profile.scss";
import { ActiveSharesSection } from "./ActiveSharesSection";
import { AddFriendSection } from "./AddFriendSection";
import { AdminAnnouncementSection } from "./AdminAnnouncementSection";
import { AdminLockedItemsSection } from "./AdminLockedItemsSection";
import { AdminOrphanedDownloadsSection } from "./AdminOrphanedDownloadsSection";
import { FriendsSection } from "./FriendsSection";
import { LetterboxdIntegrationSection } from "./LetterboxdIntegrationSection";
import { LibraryStatsSection } from "./LibraryStatsSection";
import { ManageItemLockSection } from "./ManageItemLockSection";
import { PasswordChangeSection } from "./PasswordChangeSection";
import { PendingShareRequestsSection } from "./PendingShareRequestsSection";
import { ProfileInfo } from "./ProfileInfo";
import { ProfileTabs } from "./ProfileTabs";

/**
 * Profile form component
 * Displays user information in a tabbed interface
 */
export function ProfileForm() {
  return (
    <div className="profile-form">
      <div className="profile-form__container">
        <ProfileTabs
          profileContent={
            <div className="profile-form__profile-content">
              <ProfileInfo />
              <PasswordChangeSection />
            </div>
          }
          integrationsContent={
            <div className="profile-form__integrations-content">
              <LetterboxdIntegrationSection />
            </div>
          }
          friendsContent={
            <div className="profile-form__friends-content">
              <FriendsSection />
              <AddFriendSection />
            </div>
          }
          shareRequestsContent={
            <div className="profile-form__share-requests-content">
              <ActiveSharesSection />
              <PendingShareRequestsSection />
            </div>
          }
          statsContent={
            <div className="profile-form__stats-content">
              <LibraryStatsSection />
            </div>
          }
          adminContent={
            <div className="profile-form__admin-content">
              <div className="profile-form__admin-column">
                <AdminAnnouncementSection />
                <ManageItemLockSection />
                <AdminLockedItemsSection />
              </div>
              <div className="profile-form__admin-column">
                <AdminOrphanedDownloadsSection />
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
}

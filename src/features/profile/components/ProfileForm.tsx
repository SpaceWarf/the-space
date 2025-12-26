import "../styles/profile.scss";
import { ActiveSharesSection } from "./ActiveSharesSection";
import { AddFriendSection } from "./AddFriendSection";
import { AdminLockedItemsSection } from "./AdminLockedItemsSection";
import { FriendsSection } from "./FriendsSection";
import { PendingShareRequestsSection } from "./PendingShareRequestsSection";
import { ProfileInfo } from "./ProfileInfo";
import { ProfileTabs } from "./ProfileTabs";
import { RecentlyWatchedSection } from "./RecentlyWatchedSection";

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
              <RecentlyWatchedSection />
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
          adminContent={
            <div className="profile-form__admin-content">
              <AdminLockedItemsSection />
            </div>
          }
        />
      </div>
    </div>
  );
}

import { useState } from "react";
import { useUserRole } from "../../../hooks";
import "../styles/profile-tabs.scss";

/**
 * Profile tab type
 */
type ProfileTab = "profile" | "friends" | "share-requests" | "admin";

/**
 * Profile tabs component props
 */
type ProfileTabsProps = {
  /** Content for Profile tab */
  profileContent: React.ReactNode;
  /** Content for Friends tab */
  friendsContent: React.ReactNode;
  /** Content for Share Requests tab */
  shareRequestsContent: React.ReactNode;
  /** Content for Admin tab */
  adminContent: React.ReactNode;
};

/**
 * Profile tabs component
 * Displays tabs for different profile sections
 */
export function ProfileTabs({
  profileContent,
  friendsContent,
  shareRequestsContent,
  adminContent,
}: ProfileTabsProps) {
  const { admin } = useUserRole();
  const [activeTab, setActiveTab] = useState<ProfileTab>("profile");

  /**
   * Handles tab selection
   */
  const handleTabChange = (tab: ProfileTab) => {
    setActiveTab(tab);
  };

  return (
    <div className="profile-tabs">
      <div className="profile-tabs__header">
        <div className="profile-tabs__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            className={`profile-tabs__tab ${
              activeTab === "profile" ? "profile-tabs__tab--active" : ""
            }`}
            onClick={() => handleTabChange("profile")}
            aria-selected={activeTab === "profile"}
            aria-controls="profile-panel"
            id="profile-tab"
          >
            Profile
          </button>
          <button
            type="button"
            role="tab"
            className={`profile-tabs__tab ${
              activeTab === "friends" ? "profile-tabs__tab--active" : ""
            }`}
            onClick={() => handleTabChange("friends")}
            aria-selected={activeTab === "friends"}
            aria-controls="friends-panel"
            id="friends-tab"
          >
            Friends
          </button>
          <button
            type="button"
            role="tab"
            className={`profile-tabs__tab ${
              activeTab === "share-requests"
                ? "profile-tabs__tab--active"
                : ""
            }`}
            onClick={() => handleTabChange("share-requests")}
            aria-selected={activeTab === "share-requests"}
            aria-controls="share-requests-panel"
            id="share-requests-tab"
          >
            Sharing
          </button>
          {admin && (
            <button
              type="button"
              role="tab"
              className={`profile-tabs__tab ${
                activeTab === "admin" ? "profile-tabs__tab--active" : ""
              }`}
              onClick={() => handleTabChange("admin")}
              aria-selected={activeTab === "admin"}
              aria-controls="admin-panel"
              id="admin-tab"
            >
              Admin
            </button>
          )}
        </div>
      </div>
      <div className="profile-tabs__content">
        {activeTab === "profile" && (
          <div
            role="tabpanel"
            id="profile-panel"
            aria-labelledby="profile-tab"
            className="profile-tabs__panel"
          >
            {profileContent}
          </div>
        )}
        {activeTab === "friends" && (
          <div
            role="tabpanel"
            id="friends-panel"
            aria-labelledby="friends-tab"
            className="profile-tabs__panel"
          >
            {friendsContent}
          </div>
        )}
        {activeTab === "share-requests" && (
          <div
            role="tabpanel"
            id="share-requests-panel"
            aria-labelledby="share-requests-tab"
            className="profile-tabs__panel"
          >
            {shareRequestsContent}
          </div>
        )}
        {admin && activeTab === "admin" && (
          <div
            role="tabpanel"
            id="admin-panel"
            aria-labelledby="admin-tab"
            className="profile-tabs__panel"
          >
            {adminContent}
          </div>
        )}
      </div>
    </div>
  );
}


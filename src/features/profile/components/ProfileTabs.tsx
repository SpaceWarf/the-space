import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { useUserRole } from "../../../hooks";
import "../styles/profile-tabs.scss";

/**
 * Profile tab type
 */
type ProfileTab =
  | "profile"
  | "integrations"
  | "friends"
  | "share-requests"
  | "stats"
  | "admin";

/**
 * Profile tabs component props
 */
type ProfileTabsProps = {
  /** Content for Profile tab */
  profileContent: React.ReactNode;
  /** Content for Integrations tab */
  integrationsContent: React.ReactNode;
  /** Content for Friends tab */
  friendsContent: React.ReactNode;
  /** Content for Share Requests tab */
  shareRequestsContent: React.ReactNode;
  /** Content for Stats tab */
  statsContent: React.ReactNode;
  /** Content for Admin tab */
  adminContent: React.ReactNode;
};

/**
 * Profile tabs component
 * Displays tabs for different profile sections
 */
export function ProfileTabs({
  profileContent,
  integrationsContent,
  friendsContent,
  shareRequestsContent,
  statsContent,
  adminContent,
}: ProfileTabsProps) {
  const { admin } = useUserRole();
  const [searchParams, setSearchParams] = useSearchParams();

  /**
   * Maps URL tab parameter to ProfileTab type
   */
  const getTabFromUrl = (): ProfileTab => {
    const tabParam = searchParams.get("tab");
    const validTabs: ProfileTab[] = [
      "profile",
      "integrations",
      "friends",
      "share-requests",
      "stats",
      "admin",
    ];
    if (tabParam && validTabs.includes(tabParam as ProfileTab)) {
      // Only allow admin tab if user is admin
      if (tabParam === "admin" && !admin) {
        return "profile";
      }
      return tabParam as ProfileTab;
    }
    return "profile";
  };

  const [activeTab, setActiveTab] = useState<ProfileTab>(getTabFromUrl);

  /**
   * Syncs active tab when URL changes (e.g., browser back/forward)
   */
  useEffect(() => {
    const tabFromUrl = getTabFromUrl();
    if (tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  /**
   * Updates URL when tab changes
   */
  useEffect(() => {
    const currentTab = searchParams.get("tab");
    const expectedTab = activeTab === "profile" ? null : activeTab;
    
    // Only update URL if it doesn't match the current tab
    if (currentTab !== expectedTab) {
      const params = new URLSearchParams(searchParams);
      if (activeTab === "profile") {
        // Remove tab param for default tab
        params.delete("tab");
      } else {
        params.set("tab", activeTab);
      }
      setSearchParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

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
              activeTab === "integrations" ? "profile-tabs__tab--active" : ""
            }`}
            onClick={() => handleTabChange("integrations")}
            aria-selected={activeTab === "integrations"}
            aria-controls="integrations-panel"
            id="integrations-tab"
          >
            Integrations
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
          <button
            type="button"
            role="tab"
            className={`profile-tabs__tab ${
              activeTab === "stats" ? "profile-tabs__tab--active" : ""
            }`}
            onClick={() => handleTabChange("stats")}
            aria-selected={activeTab === "stats"}
            aria-controls="stats-panel"
            id="stats-tab"
          >
            Stats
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
        {activeTab === "integrations" && (
          <div
            role="tabpanel"
            id="integrations-panel"
            aria-labelledby="integrations-tab"
            className="profile-tabs__panel"
          >
            {integrationsContent}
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
        {activeTab === "stats" && (
          <div
            role="tabpanel"
            id="stats-panel"
            aria-labelledby="stats-tab"
            className="profile-tabs__panel"
          >
            {statsContent}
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


import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useSearchParams } from "react-router";
import { useUserRole } from "../../../hooks";
import { DataContext } from "../../../contexts/DataContext";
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
 * Profile tab definition
 */
type ProfileTabDefinition = {
  /** Tab identifier (also the URL ?tab= value) */
  id: ProfileTab;
  /** Visible label */
  label: string;
  /** Optional incoming-request count shown as a badge */
  badge?: number;
  /** Screen-reader description of the badge count */
  badgeLabel?: string;
};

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
  const { userData, friendRequests, shareRequests } = useContext(DataContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const tablistRef = useRef<HTMLDivElement>(null);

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
   * Counts incoming pending friend requests addressed to the current user
   */
  const incomingFriendRequests = useMemo(() => {
    if (!userData) {
      return 0;
    }
    return friendRequests.filter(
      (req) =>
        req.status === "pending" &&
        req.toUserId === userData.id &&
        !req.deleted
    ).length;
  }, [friendRequests, userData]);

  /**
   * Counts incoming pending share requests addressed to the current user
   */
  const incomingShareRequests = useMemo(() => {
    if (!userData) {
      return 0;
    }
    return shareRequests.filter(
      (req) =>
        req.status === "pending" &&
        req.toUserId === userData.id &&
        !req.deleted
    ).length;
  }, [shareRequests, userData]);

  /**
   * Tab definitions in display order
   */
  const tabs = useMemo(() => {
    const definitions: ProfileTabDefinition[] = [
      { id: "profile", label: "Profile" },
      { id: "integrations", label: "Integrations" },
      {
        id: "friends",
        label: "Friends",
        badge: incomingFriendRequests,
        badgeLabel: "incoming friend requests",
      },
      {
        id: "share-requests",
        label: "Sharing",
        badge: incomingShareRequests,
        badgeLabel: "incoming share requests",
      },
      { id: "stats", label: "Stats" },
    ];
    if (admin) {
      definitions.push({ id: "admin", label: "Admin" });
    }
    return definitions;
  }, [admin, incomingFriendRequests, incomingShareRequests]);

  /**
   * Handles tab selection
   */
  const handleTabChange = (tab: ProfileTab) => {
    setActiveTab(tab);
  };

  /**
   * WAI-ARIA tabs pattern: arrow keys move between tabs (roving tabindex)
   */
  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let nextIndex: number | null = null;
    const currentIndex = tabs.findIndex((tab) => tab.id === activeTab);

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab.id);
    const button = tablistRef.current?.querySelector<HTMLButtonElement>(
      `[data-tab="${nextTab.id}"]`
    );
    button?.focus();
  };

  /**
   * Renders the accessible name for a tab button (includes badge count for screen readers)
   */
  const getTabAriaLabel = (tab: ProfileTabDefinition): string | undefined => {
    if (tab.badge && tab.badge > 0 && tab.badgeLabel) {
      return `${tab.label}, ${tab.badge} ${tab.badgeLabel}`;
    }
    return undefined;
  };

  return (
    <div className="profile-tabs">
      <div className="profile-tabs__header">
        <div
          className="profile-tabs__tabs"
          role="tablist"
          aria-label="Profile sections"
          ref={tablistRef}
          onKeyDown={handleTabKeyDown}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-tab={tab.id}
              className={`profile-tabs__tab ${
                activeTab === tab.id ? "profile-tabs__tab--active" : ""
              }`}
              onClick={() => handleTabChange(tab.id)}
              aria-selected={activeTab === tab.id}
              aria-controls={`${tab.id}-panel`}
              id={`${tab.id}-tab`}
              aria-label={getTabAriaLabel(tab)}
              tabIndex={activeTab === tab.id ? 0 : -1}
            >
              {tab.label}
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="count-pill" aria-hidden="true">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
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

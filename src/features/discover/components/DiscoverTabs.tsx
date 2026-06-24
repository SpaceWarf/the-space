import { useNavigate } from "react-router";
import { ROUTES } from "../../../constants";
import "../styles/discover-tabs.scss";

/**
 * The principal Discover tabs.
 */
export type DiscoverTab = "movies" | "tv" | "recently-added" | "recommendations";

/**
 * Props for the DiscoverTabs component.
 */
interface DiscoverTabsProps {
  /** The currently active tab */
  activeTab: DiscoverTab;
  /** Called when a tab is selected */
  onTabChange: (tab: DiscoverTab) => void;
  /** Whether a Letterboxd username is connected (enables the recommendations tab) */
  hasUsername: boolean;
}

/**
 * Tab bar driving the Discover page content. The Letterboxd Recommendations tab
 * is disabled (with a prompting tooltip) until a username is connected.
 */
export function DiscoverTabs({
  activeTab,
  onTabChange,
  hasUsername,
}: DiscoverTabsProps) {
  const navigate = useNavigate();

  /**
   * Handles the Letterboxd tab: switches to it when connected, otherwise
   * redirects to the Profile Integrations tab to connect an account.
   */
  const handleRecommendationsClick = (): void => {
    if (hasUsername) {
      onTabChange("recommendations");
    } else {
      navigate(`${ROUTES.PROFILE}?tab=integrations`);
    }
  };

  return (
    <div className="discover-tabs" role="tablist" aria-label="Discover views">
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === "movies"}
        className={`discover-tabs__tab ${
          activeTab === "movies" ? "discover-tabs__tab--active" : ""
        }`}
        onClick={() => onTabChange("movies")}
      >
        <i className="fas fa-film" aria-hidden="true" />
        <span>Movies</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === "tv"}
        className={`discover-tabs__tab ${
          activeTab === "tv" ? "discover-tabs__tab--active" : ""
        }`}
        onClick={() => onTabChange("tv")}
      >
        <i className="fas fa-tv" aria-hidden="true" />
        <span>TV Series</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === "recently-added"}
        className={`discover-tabs__tab ${
          activeTab === "recently-added" ? "discover-tabs__tab--active" : ""
        }`}
        onClick={() => onTabChange("recently-added")}
      >
        <i className="fas fa-clock-rotate-left" aria-hidden="true" />
        <span>Recently Added</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === "recommendations"}
        aria-disabled={!hasUsername}
        className={`discover-tabs__tab ${
          activeTab === "recommendations" ? "discover-tabs__tab--active" : ""
        } ${!hasUsername ? "discover-tabs__tab--disabled" : ""}`}
        onClick={handleRecommendationsClick}
        title={
          hasUsername
            ? undefined
            : "Click to connect your Letterboxd account in Profile"
        }
      >
        <span className="discover-tabs__letterboxd-logo" aria-hidden="true">
          <span className="discover-tabs__letterboxd-dot discover-tabs__letterboxd-dot--orange" />
          <span className="discover-tabs__letterboxd-dot discover-tabs__letterboxd-dot--green" />
          <span className="discover-tabs__letterboxd-dot discover-tabs__letterboxd-dot--blue" />
        </span>
        <span>Letterboxd Recommendations</span>
      </button>
    </div>
  );
}

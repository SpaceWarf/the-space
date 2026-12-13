import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { ROUTES } from "../../../constants";
import { DISCOVER_PANEL_ID, discoverTabId } from "../constants";
import "../styles/discover-tabs.scss";

/**
 * The principal Discover tabs.
 */
export type DiscoverTab = "movies" | "tv" | "recently-added" | "recommendations";

/**
 * The tab order of the tablist (DOM order = visual order). Arrow-key
 * navigation walks this list.
 */
const TAB_ORDER: ReadonlyArray<DiscoverTab> = [
  "movies",
  "tv",
  "recently-added",
  "recommendations",
];

/**
 * The Font Awesome icon class for each non-gated tab (the recommendations tab
 * renders the Letterboxd dot logo instead).
 */
const TAB_ICONS: Readonly<Record<DiscoverTab, string>> = {
  movies: "fas fa-film",
  tv: "fas fa-tv",
  "recently-added": "fas fa-clock-rotate-left",
  recommendations: "",
};

/**
 * The accessible name of each tab.
 */
const TAB_LABELS: Readonly<Record<DiscoverTab, string>> = {
  movies: "Movies",
  tv: "TV Series",
  "recently-added": "Recently Added",
  recommendations: "Letterboxd Recommendations",
};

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
 * The principal Discover tabs.
 *
 * Implements the ARIA tabs pattern: a roving tabindex with arrow-key navigation
 * (Left/Right wrap, Home/End jump) and automatic activation, with every tab
 * wired to the shared tabpanel via aria-controls (the panel itself is rendered
 * by the Discover page around the active tab's content).
 *
 * The Letterboxd Recommendations tab is gated until a username is connected: it
 * is aria-disabled with a screen-reader-only hint, and activating it navigates
 * to Profile → Integrations instead of switching tabs. Arrow keys move focus
 * onto it but never activate it, so keyboard users are not navigated away from
 * Discover unexpectedly.
 */
export function DiscoverTabs({
  activeTab,
  onTabChange,
  hasUsername,
}: DiscoverTabsProps) {
  const navigate = useNavigate();
  const tabRefs = useRef<
    Partial<Record<DiscoverTab, HTMLButtonElement | null>>
  >({});

  // The roving tabindex: which tab is in the tab order. It follows the active
  // tab, except that arrow keys can park focus on the gated Letterboxd tab
  // without activating it.
  const [rovingTab, setRovingTab] = useState<DiscoverTab>(activeTab);

  // When the active tab changes from outside (a click, or the URL), the roving
  // tab follows so Tab lands on the selected tab.
  useEffect(() => {
    setRovingTab(activeTab);
  }, [activeTab]);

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

  /**
   * Arrow-key navigation for the tablist. Moves focus to the target tab and
   * activates it (automatic activation), except for the gated Letterboxd tab
   * without a connected username: there, arrows move focus only.
   * @param event - The keydown event on a tab button
   * @param tab - The tab the event originated from
   */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, tab: DiscoverTab): void => {
      const index = TAB_ORDER.indexOf(tab);
      let targetIndex: number;
      switch (event.key) {
        case "ArrowRight":
          targetIndex = (index + 1) % TAB_ORDER.length;
          break;
        case "ArrowLeft":
          targetIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
          break;
        case "Home":
          targetIndex = 0;
          break;
        case "End":
          targetIndex = TAB_ORDER.length - 1;
          break;
        default:
          return;
      }
      event.preventDefault();
      const target = TAB_ORDER[targetIndex];
      setRovingTab(target);
      tabRefs.current[target]?.focus();
      // Automatic activation — except for the gated Letterboxd tab, which only
      // receives focus (activating it would navigate away from Discover).
      if (target !== "recommendations" || hasUsername) {
        onTabChange(target);
      }
    },
    [hasUsername, onTabChange]
  );

  return (
    <>
      <div className="discover-tabs" role="tablist" aria-label="Discover views">
        {TAB_ORDER.map((tab) => {
          const isActive = activeTab === tab;
          const isGated = tab === "recommendations" && !hasUsername;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              id={discoverTabId(tab)}
              aria-controls={DISCOVER_PANEL_ID}
              aria-selected={isActive}
              aria-disabled={isGated ? true : undefined}
              aria-describedby={isGated ? "discover-letterboxd-hint" : undefined}
              tabIndex={rovingTab === tab ? 0 : -1}
              className={`discover-tabs__tab ${
                isActive ? "discover-tabs__tab--active" : ""
              } ${isGated ? "discover-tabs__tab--disabled" : ""}`}
              onClick={
                tab === "recommendations"
                  ? handleRecommendationsClick
                  : () => onTabChange(tab)
              }
              onKeyDown={(event) => handleKeyDown(event, tab)}
              ref={(node) => {
                tabRefs.current[tab] = node;
              }}
              title={
                isGated
                  ? "Click to connect your Letterboxd account in Profile"
                  : undefined
              }
            >
              {tab === "recommendations" ? (
                <>
                  <span
                    className="discover-tabs__letterboxd-logo"
                    aria-hidden="true"
                  >
                    <span className="discover-tabs__letterboxd-dot discover-tabs__letterboxd-dot--orange" />
                    <span className="discover-tabs__letterboxd-dot discover-tabs__letterboxd-dot--green" />
                    <span className="discover-tabs__letterboxd-dot discover-tabs__letterboxd-dot--blue" />
                  </span>
                  <span>{TAB_LABELS[tab]}</span>
                </>
              ) : (
                <>
                  <i className={TAB_ICONS[tab]} aria-hidden="true" />
                  <span>{TAB_LABELS[tab]}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
      {/* Screen-reader-only explanation of the gated tab, referenced by its
          aria-describedby. Defined locally (not the app's .sr-only class) so
          this route chunk does not depend on another feature's stylesheet. */}
      {!hasUsername && (
        <span id="discover-letterboxd-hint" className="discover-tabs__sr-only">
          Connect your Letterboxd account in Profile to enable this tab.
        </span>
      )}
    </>
  );
}
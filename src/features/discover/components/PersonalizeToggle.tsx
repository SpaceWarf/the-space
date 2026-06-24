import { Link } from "react-router";
import { ROUTES } from "../../../constants";
import "../styles/personalize-toggle.scss";

/**
 * Props for the PersonalizeToggle component.
 */
interface PersonalizeToggleProps {
  /** Whether the user has a Letterboxd username configured */
  hasUsername: boolean;
  /** Whether personalization is currently enabled */
  value: boolean;
  /** Called with the next enabled state when toggled */
  onChange: (value: boolean) => void;
  /** Whether the taste profile is currently loading */
  loading: boolean;
}

/**
 * Toggle that enables Letterboxd-based personalization of the Discover feed.
 * When no username is set, the toggle is disabled and links to the Profile
 * Integrations tab.
 */
export function PersonalizeToggle({
  hasUsername,
  value,
  onChange,
  loading,
}: PersonalizeToggleProps) {
  const isOn = hasUsername && value;

  return (
    <div className="personalize-toggle">
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        className={`personalize-toggle__switch ${
          isOn ? "personalize-toggle__switch--on" : ""
        }`}
        onClick={() => onChange(!value)}
        disabled={!hasUsername || loading}
        aria-label="Personalize with Letterboxd"
      >
        <span className="personalize-toggle__track">
          <span className="personalize-toggle__thumb" />
        </span>
      </button>
      <div className="personalize-toggle__text">
        <span className="personalize-toggle__label">
          Personalize with Letterboxd
        </span>
        {loading ? (
          <span className="personalize-toggle__hint">
            Building your taste profile...
          </span>
        ) : hasUsername ? null : (
          <Link
            to={`${ROUTES.PROFILE}?tab=integrations`}
            className="personalize-toggle__hint personalize-toggle__hint--link"
          >
            Set your username in Profile
          </Link>
        )}
      </div>
    </div>
  );
}

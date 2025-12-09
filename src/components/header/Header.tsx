import { useContext, useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import logoImage from "../../assets/logo.webp";
import tmdbLogo from "../../assets/tmdb.svg";
import { UI_CONSTANTS } from "../../constants/ui";
import { AuthContext } from "../../contexts/AuthContext";
import { DataContext } from "../../contexts/DataContext";
import { useFriendRequestCount } from "../../features/profile";
import "./header.scss";

/**
 * Header component for the application
 * Contains logo, navigation, and user profile dropdown
 */
export function Header() {
  const { logout } = useContext(AuthContext);
  const { userData } = useContext(DataContext);
  const navigate = useNavigate();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { count: friendRequestCount } = useFriendRequestCount();

  /**
   * Handles logout action
   */
  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      // ErrorHandler will be called by AuthContext
      // This is just a fallback
    }
  };

  /**
   * Handles profile navigation
   */
  const handleProfile = () => {
    setIsDropdownOpen(false);
    navigate("/profile");
  };

  /**
   * Closes dropdown when clicking outside
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDropdownOpen]);

  /**
   * Gets user initials for profile indicator from username
   */
  const getUserInitials = (): string => {
    if (!userData?.name) {
      return "U";
    }

    const name = userData.name.trim();
    const parts = name.split(/\s+/);

    // If name has multiple words, use first letter of first and last word
    if (parts.length >= 2) {
      const firstInitial = parts[0][0] || "";
      const lastInitial = parts[parts.length - 1][0] || "";
      return `${firstInitial}${lastInitial}`.toUpperCase();
    }

    // If single word, use first two letters
    if (name.length >= 2) {
      return name.substring(0, 2).toUpperCase();
    }

    // If single character, use it twice
    return `${name[0]}${name[0]}`.toUpperCase();
  };

  return (
    <header className="header">
      <div className="header__container">
        {/* Logo and App Name */}
        <Link to="/" className="header__brand" aria-label="Go to home page">
          <img src={logoImage} alt="The Space" className="header__logo" />
          <div className="header__brand-text">
            <span className="header__app-name">THE SPACE</span>
            <div className="header__subtitle">
              <span className="header__subtitle-text">Powered by</span>
              <img src={tmdbLogo} alt="TMDB" className="header__tmdb-logo" />
            </div>
          </div>
        </Link>

        {/* Navigation Menu */}
        <nav className="header__nav" aria-label="Main navigation">
          <NavLink
            to="/"
            className={({ isActive }: { isActive: boolean }) =>
              `header__nav-button ${
                isActive ? "header__nav-button--active" : ""
              }`
            }
            aria-label="Home"
          >
            <i className="fas fa-home" aria-hidden="true" />
            <span data-text="Home">Home</span>
          </NavLink>
          <NavLink
            to="/library"
            className={({ isActive }: { isActive: boolean }) =>
              `header__nav-button ${
                isActive ? "header__nav-button--active" : ""
              }`
            }
            aria-label="Library"
          >
            <i className="fas fa-bookmark" aria-hidden="true" />
            <span data-text="Library">Library</span>
          </NavLink>
          <NavLink
            to="/collections"
            className={({ isActive }: { isActive: boolean }) =>
              `header__nav-button ${
                isActive ? "header__nav-button--active" : ""
              }`
            }
            aria-label="Collections"
          >
            <i className="fas fa-list" aria-hidden="true" />
            <span data-text="Collections">Collections</span>
          </NavLink>
          <NavLink
            to="/rankings"
            className={({ isActive }: { isActive: boolean }) =>
              `header__nav-button ${
                isActive ? "header__nav-button--active" : ""
              }`
            }
            aria-label="Rankings"
          >
            <i className="fas fa-ranking-star" aria-hidden="true" />
            <span data-text="Rankings">Rankings</span>
          </NavLink>
        </nav>

        {/* Profile Indicator with Dropdown */}
        <div className="header__profile" ref={dropdownRef}>
          <button
            type="button"
            className="header__profile-button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            aria-expanded={isDropdownOpen}
            aria-haspopup="true"
            aria-label={`User menu${friendRequestCount > 0 ? `, ${friendRequestCount} friend request${friendRequestCount !== 1 ? "s" : ""} pending` : ""}`}
          >
            <span className="header__profile-initials" aria-hidden="true">
              {getUserInitials()}
            </span>
            {friendRequestCount > 0 && (
              <span className="header__profile-badge" aria-label={`${friendRequestCount} friend request${friendRequestCount !== 1 ? "s" : ""} pending`}>
                {friendRequestCount > UI_CONSTANTS.BADGE_MAX_COUNT ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+` : friendRequestCount}
              </span>
            )}
          </button>

          {isDropdownOpen && (
            <div className="header__dropdown" role="menu" aria-label="User menu">
              <button
                type="button"
                className="header__dropdown-item header__dropdown-item--profile"
                onClick={handleProfile}
                role="menuitem"
                aria-label={`Profile${friendRequestCount > 0 ? `, ${friendRequestCount} friend request${friendRequestCount !== 1 ? "s" : ""} pending` : ""}`}
              >
                <i className="fas fa-user" aria-hidden="true" />
                <span>Profile</span>
                {friendRequestCount > 0 && (
                  <span className="header__dropdown-badge" aria-label={`${friendRequestCount} friend request${friendRequestCount !== 1 ? "s" : ""} pending`}>
                    {friendRequestCount > UI_CONSTANTS.BADGE_MAX_COUNT ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+` : friendRequestCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                className="header__dropdown-item"
                onClick={handleLogout}
                role="menuitem"
                aria-label="Logout"
              >
                <i className="fas fa-sign-out-alt" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

import { useContext, useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import logoImage from "../../assets/logo.webp";
import tmdbLogo from "../../assets/tmdb.svg";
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
      console.error("Logout failed:", error);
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
        <Link to="/" className="header__brand">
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
        <nav className="header__nav">
          <NavLink
            to="/"
            className={({ isActive }) =>
              `header__nav-button ${
                isActive ? "header__nav-button--active" : ""
              }`
            }
          >
            <i className="fas fa-home" />
            <span data-text="Home">Home</span>
          </NavLink>
          <NavLink
            to="/library"
            className={({ isActive }) =>
              `header__nav-button ${
                isActive ? "header__nav-button--active" : ""
              }`
            }
          >
            <i className="fas fa-bookmark" />
            <span data-text="Library">Library</span>
          </NavLink>
          <NavLink
            to="/collections"
            className={({ isActive }) =>
              `header__nav-button ${
                isActive ? "header__nav-button--active" : ""
              }`
            }
          >
            <i className="fas fa-list" />
            <span data-text="Collections">Collections</span>
          </NavLink>
          <NavLink
            to="/rankings"
            className={({ isActive }) =>
              `header__nav-button ${
                isActive ? "header__nav-button--active" : ""
              }`
            }
          >
            <i className="fas fa-ranking-star" />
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
          >
            <span className="header__profile-initials">
              {getUserInitials()}
            </span>
            {friendRequestCount > 0 && (
              <span className="header__profile-badge">
                {friendRequestCount > 99 ? "99+" : friendRequestCount}
              </span>
            )}
          </button>

          {isDropdownOpen && (
            <div className="header__dropdown">
              <button
                type="button"
                className="header__dropdown-item header__dropdown-item--profile"
                onClick={handleProfile}
              >
                <i className="fas fa-user" />
                <span>Profile</span>
                {friendRequestCount > 0 && (
                  <span className="header__dropdown-badge">
                    {friendRequestCount > 99 ? "99+" : friendRequestCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                className="header__dropdown-item"
                onClick={handleLogout}
              >
                <i className="fas fa-sign-out-alt" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

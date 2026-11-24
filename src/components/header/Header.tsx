import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import logoImage from "../../assets/logo.webp";
import tmdbLogo from "../../assets/tmdb.svg";
import jellyfinLogo from "../../assets/jellyfin.svg";
import seerrLogo from "../../assets/seerr.svg";
import { UI_CONSTANTS } from "../../constants/ui";
import { AuthContext } from "../../contexts/AuthContext";
import { DataContext } from "../../contexts/DataContext";
import { getUserInitials } from "../../utils/userInitials";
import { NotificationsDropdown } from "../notifications";
import "./header.scss";

/**
 * Header component for the application
 * Contains logo, navigation, and user profile dropdown
 */
export function Header() {
  const { logout } = useContext(AuthContext);
  const { userData, shareRequests, friendRequests, notifications } =
    useContext(DataContext);
  const navigate = useNavigate();
  const location = useLocation();
  // "Lists" hub is active for both collections and rankings routes.
  const isListsActive =
    location.pathname.startsWith("/collections") ||
    location.pathname.startsWith("/rankings");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const notificationsButtonRef = useRef<HTMLButtonElement>(null);

  /**
   * Gets pending notifications count (share requests + friend requests + import notifications)
   */
  const pendingNotificationCount = useMemo(() => {
    if (!userData) {
      return 0;
    }
    const pendingShareRequests = shareRequests.filter(
      (req) =>
        req.status === "pending" && req.toUserId === userData.id && !req.deleted
    ).length;
    const pendingFriendRequests = friendRequests.filter(
      (req) =>
        req.status === "pending" && req.toUserId === userData.id && !req.deleted
    ).length;
    const undismissedImportNotifications = notifications.filter(
      (notif) =>
        notif.type === "import" &&
        notif.userId === userData.id &&
        !notif.dismissed &&
        !notif.deleted
    ).length;
    return (
      pendingShareRequests +
      pendingFriendRequests +
      undismissedImportNotifications
    );
  }, [shareRequests, friendRequests, notifications, userData]);

  /**
   * Handles logout action
   */
  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch {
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
   * Closes dropdowns when clicking outside
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      
      // Don't close if clicking the notifications button
      if (notificationsButtonRef.current && notificationsButtonRef.current.contains(target)) {
        return;
      }
      
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        setIsDropdownOpen(false);
      }
      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(target)
      ) {
        setIsNotificationsOpen(false);
      }
    };

    if (isDropdownOpen || isNotificationsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDropdownOpen, isNotificationsOpen]);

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
            end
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
          <Link
            to="/collections"
            className={`header__nav-button ${
              isListsActive ? "header__nav-button--active" : ""
            }`}
            aria-label="Lists"
            aria-current={isListsActive ? "page" : undefined}
          >
            <i className="fas fa-list" aria-hidden="true" />
            <span data-text="Lists">Lists</span>
          </Link>
          <NavLink
            to="/discover"
            className={({ isActive }: { isActive: boolean }) =>
              `header__nav-button ${
                isActive ? "header__nav-button--active" : ""
              }`
            }
            aria-label="Discover"
          >
            <i className="fas fa-compass" aria-hidden="true" />
            <span data-text="Discover">Discover</span>
          </NavLink>
        </nav>

        {/* Notifications and Profile */}
        <div className="header__actions">
          <a href="https://watch.the-space.tv" target="_blank" rel="noopener noreferrer" className="header__app-link" aria-label="Open Jellyfin (opens in a new tab)" title="Jellyfin">
            <img src={jellyfinLogo} alt="" />
          </a>
          <a href="https://request.the-space.tv" target="_blank" rel="noopener noreferrer" className="header__app-link" aria-label="Open Seerr (opens in a new tab)" title="Seerr">
            <img src={seerrLogo} alt="" />
          </a>
          {/* Notifications Dropdown */}
          <div className="header__notifications" ref={notificationsRef}>
            <button
              ref={notificationsButtonRef}
              type="button"
              className="header__notifications-button"
              onClick={(e) => {
                e.stopPropagation();
                setIsNotificationsOpen(!isNotificationsOpen);
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
              }}
              aria-expanded={isNotificationsOpen}
              aria-haspopup="true"
              aria-label={`Notifications${
                pendingNotificationCount > 0
                  ? `, ${pendingNotificationCount} pending notification${
                      pendingNotificationCount !== 1 ? "s" : ""
                    }`
                  : ""
              }`}
            >
              <i className="fas fa-bell" aria-hidden="true" />
              {pendingNotificationCount > 0 && (
                <span
                  className="header__notifications-badge"
                  aria-label={`${pendingNotificationCount} pending notification${
                    pendingNotificationCount !== 1 ? "s" : ""
                  }`}
                >
                  {pendingNotificationCount > UI_CONSTANTS.BADGE_MAX_COUNT
                    ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                    : pendingNotificationCount}
                </span>
              )}
            </button>
            {isNotificationsOpen && (
              <NotificationsDropdown
                isOpen={isNotificationsOpen}
                onClose={() => setIsNotificationsOpen(false)}
              />
            )}
          </div>

          {/* Profile Indicator with Dropdown */}
          <div className="header__profile" ref={dropdownRef}>
            <button
              type="button"
              className="header__profile-button"
              onClick={(e) => {
                e.stopPropagation();
                setIsDropdownOpen(!isDropdownOpen);
              }}
              aria-expanded={isDropdownOpen}
              aria-haspopup="true"
              aria-label="User menu"
            >
              <span className="header__profile-initials" aria-hidden="true">
                {getUserInitials(userData)}
              </span>
            </button>

            {isDropdownOpen && (
              <div
                className="header__dropdown"
                role="menu"
                aria-label="User menu"
              >
                <button
                  type="button"
                  className="header__dropdown-item header__dropdown-item--profile"
                  onClick={handleProfile}
                  role="menuitem"
                  aria-label="Profile"
                >
                  <i className="fas fa-user" aria-hidden="true" />
                  <span>Profile</span>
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
      </div>
    </header>
  );
}

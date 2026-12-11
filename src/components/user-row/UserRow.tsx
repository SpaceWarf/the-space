import type { ReactNode } from "react";
import { getUserInitials } from "../../utils/userInitials";
import { Skeleton } from "../skeleton/Skeleton";
import type { User } from "../../state/user";
import "./user-row.scss";

/**
 * Derives a stable background color for a user's avatar from their id.
 * The same user always gets the same color, which makes lists scannable.
 */
function avatarBackgroundColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 45%, 38%)`;
}

/**
 * UserRow component props
 */
type UserRowProps = {
  /** The user to display; null renders an "Unknown User" placeholder */
  user: User | null;
  /** Optional secondary content below the name (code chip, status pill, details) */
  secondary?: ReactNode;
  /** Optional trailing action(s) */
  actions?: ReactNode;
  /** Additional CSS class names for the row */
  className?: string;
};

/**
 * UserRow component
 * Shared row anatomy for user lists: avatar, name, optional secondary
 * content, and optional trailing actions. Used across the profile's
 * Friends and Sharing tabs.
 */
export function UserRow({
  user,
  secondary,
  actions,
  className = "",
}: UserRowProps) {
  return (
    <div className={`user-row${className ? ` ${className}` : ""}`}>
      <div
        className="user-row__avatar"
        style={
          user ? { backgroundColor: avatarBackgroundColor(user.id) } : undefined
        }
        aria-hidden="true"
      >
        {getUserInitials(user)}
      </div>
      <div className="user-row__info">
        <p className="user-row__name">{user?.name || "Unknown User"}</p>
        {secondary && <div className="user-row__secondary">{secondary}</div>}
      </div>
      {actions && <div className="user-row__actions">{actions}</div>}
    </div>
  );
}

/**
 * UserRowSkeleton component props
 */
type UserRowSkeletonProps = {
  /** Number of text lines to render under the avatar (1-2) */
  lines?: number;
};

/**
 * UserRowSkeleton component
 * Placeholder that mimics the UserRow anatomy while a user list loads.
 */
export function UserRowSkeleton({ lines = 2 }: UserRowSkeletonProps) {
  return (
    <div className="user-row-skeleton" aria-hidden="true">
      <Skeleton width="40px" height="40px" shape="circle" />
      <div className="user-row-skeleton__lines">
        <Skeleton width="45%" height="16px" shape="text" />
        {lines > 1 && <Skeleton width="30%" height="12px" shape="text" />}
      </div>
    </div>
  );
}

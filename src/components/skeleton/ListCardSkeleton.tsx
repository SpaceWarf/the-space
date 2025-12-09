import { UI_CONSTANTS } from "../../constants/ui";
import { Skeleton } from "./Skeleton";
import "./list-card-skeleton.scss";

/**
 * ListCardSkeleton component props
 */
type ListCardSkeletonProps = {
  /** Additional CSS class names */
  className?: string;
};

/**
 * Skeleton loader for list cards
 * Matches the structure of ListCard component
 */
export function ListCardSkeleton({ className = "" }: ListCardSkeletonProps) {
  return (
    <div className={`list-card-skeleton ${className}`} aria-hidden="true">
      <div className="list-card-skeleton__header">
        <Skeleton width="60%" height={24} />
        <Skeleton width={32} height={32} circle />
      </div>
      <div className="list-card-skeleton__posters">
        {Array.from({ length: UI_CONSTANTS.PREVIEW_ITEMS_COUNT }).map((_, index) => (
          <Skeleton key={index} className="list-card-skeleton__poster" />
        ))}
      </div>
      <div className="list-card-skeleton__footer">
        <Skeleton width="40%" height={16} />
        <Skeleton width="30%" height={16} />
      </div>
    </div>
  );
}


import { Skeleton } from "./Skeleton";
import "./poster-skeleton.scss";

/**
 * PosterSkeleton component props
 */
type PosterSkeletonProps = {
  /** Additional CSS class names */
  className?: string;
};

/**
 * Skeleton loader for poster images
 * Matches the aspect ratio and styling of Poster component
 */
export function PosterSkeleton({ className = "" }: PosterSkeletonProps) {
  return (
    <div className={`poster-skeleton ${className}`} aria-hidden="true">
      <Skeleton className="poster-skeleton__image" circle={false} />
    </div>
  );
}


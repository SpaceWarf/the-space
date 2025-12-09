import React from "react";
import "./skeleton.scss";

/**
 * Skeleton component props
 */
type SkeletonProps = {
  /** Width of the skeleton (CSS value) */
  width?: string | number;
  /** Height of the skeleton (CSS value) */
  height?: string | number;
  /** Whether the skeleton is circular */
  circle?: boolean;
  /** Additional CSS class names */
  className?: string;
  /** Number of skeleton lines to render (for text skeletons) */
  lines?: number;
  /** Whether to show animation */
  animated?: boolean;
};

/**
 * Generic skeleton loader component
 * Provides a placeholder for content while loading
 */
export function Skeleton({
  width,
  height,
  circle = false,
  className = "",
  lines,
  animated = true,
}: SkeletonProps) {
  const style: React.CSSProperties = {
    width: width ? (typeof width === "number" ? `${width}px` : width) : undefined,
    height: height ? (typeof height === "number" ? `${height}px` : height) : undefined,
    borderRadius: circle ? "50%" : undefined,
  };

  const classNames = [
    "skeleton",
    circle ? "skeleton--circle" : "",
    animated ? "skeleton--animated" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (lines && lines > 0) {
    return (
      <div className="skeleton__container">
        {Array.from({ length: lines }).map((_, index) => (
          <div
            key={index}
            className={classNames}
            style={index === lines - 1 ? { width: "60%" } : style}
            aria-hidden="true"
          />
        ))}
      </div>
    );
  }

  return <div className={classNames} style={style} aria-hidden="true" />;
}


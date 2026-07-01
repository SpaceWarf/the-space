import type { KeyboardEvent } from "react";
import { ProgressRing } from "../progress-ring";
import "./featured-hero.scss";

/**
 * A single poster shown in the featured hero poster strip.
 */
export type FeaturedHeroPoster = {
  /** Stable React key */
  key: string;
  /** Fully-resolved poster image URL */
  posterUrl: string;
  /** Accessible title for the poster image */
  title: string;
  /** Optional rank number (renders a rank badge when present) */
  rank?: number;
};

/**
 * Visual variants for a hero stat chip.
 */
export type FeaturedHeroStatVariant =
  | "default"
  | "watched"
  | "watching"
  | "warning";

/**
 * A single stat chip shown in the featured hero.
 */
export type FeaturedHeroStat = {
  /** Stable React key */
  key: string;
  /** Font Awesome icon class (e.g. "fas fa-list") */
  icon: string;
  /** Text label for the stat */
  label: string;
  /** Optional color variant */
  variant?: FeaturedHeroStatVariant;
};

/**
 * Props for the FeaturedHero presentational component.
 */
type FeaturedHeroProps = {
  /** Small uppercase label above the title (e.g. "Featured Collection") */
  eyebrow: string;
  /** Main hero title */
  title: string;
  /** Blurred backdrop image URL (typically the first item's poster) */
  backdropUrl: string;
  /** Posters rendered in the right-hand strip */
  posters: FeaturedHeroPoster[];
  /** Stat chips rendered under the title */
  stats: FeaturedHeroStat[];
  /** Label for the primary call-to-action button */
  ctaLabel: string;
  /** Invoked when the hero (or its CTA) is activated */
  onOpen: () => void;
  /** Whether to show a pinned indicator in the eyebrow */
  pinned?: boolean;
  /** Optional completion percentage (0-100) rendering a progress ring */
  progress?: number;
  /** Optional label rendered beneath the progress ring value */
  progressLabel?: string;
};

/**
 * FeaturedHero component
 * Editorial "spotlight" surface shown at the top of the Collections and
 * Rankings index pages. Renders a blurred backdrop, title, stats, an optional
 * completion ring, and a strip of posters. The entire surface is clickable.
 */
export function FeaturedHero({
  eyebrow,
  title,
  backdropUrl,
  posters,
  stats,
  ctaLabel,
  onOpen,
  pinned = false,
  progress,
  progressLabel,
}: FeaturedHeroProps) {
  /**
   * Handles keyboard activation (Enter / Space) for the clickable surface.
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <div
      className="featured-hero"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={handleKeyDown}
      aria-label={`${eyebrow}: ${title}`}
    >
      {backdropUrl ? (
        <div
          className="featured-hero__backdrop"
          style={{ backgroundImage: `url(${backdropUrl})` }}
          aria-hidden="true"
        />
      ) : null}
      <div className="featured-hero__scrim" aria-hidden="true" />

      <div className="featured-hero__content">
        <div className="featured-hero__info">
          <div className="featured-hero__eyebrow">
            {pinned ? (
              <i className="fas fa-thumbtack" aria-hidden="true" />
            ) : (
              <i className="fas fa-star" aria-hidden="true" />
            )}
            <span>{eyebrow}</span>
          </div>

          <h2 className="featured-hero__title" title={title}>
            {title}
          </h2>

          <div className="featured-hero__meta">
            {progress !== undefined ? (
              <ProgressRing
                progress={progress}
                label={progressLabel ?? "complete"}
              />
            ) : null}

            <div className="featured-hero__stats">
              {stats.map((stat) => (
                <span
                  key={stat.key}
                  className={`featured-hero__stat featured-hero__stat--${stat.variant ?? "default"}`}
                >
                  <i className={stat.icon} aria-hidden="true" />
                  {stat.label}
                </span>
              ))}
            </div>
          </div>

          <span className="featured-hero__cta">
            <i className="fas fa-arrow-right" aria-hidden="true" />
            {ctaLabel}
          </span>
        </div>

        {posters.length > 0 ? (
          <div className="featured-hero__posters" aria-hidden="true">
            {posters.map((poster) => (
              <div key={poster.key} className="featured-hero__poster">
                <img
                  src={poster.posterUrl}
                  alt={poster.title}
                  className="featured-hero__poster-image"
                  loading="lazy"
                />
                {poster.rank !== undefined ? (
                  <span className="featured-hero__poster-rank">
                    {poster.rank}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

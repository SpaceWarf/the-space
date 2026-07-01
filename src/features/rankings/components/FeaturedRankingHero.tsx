import { useMemo } from "react";
import { useNavigate } from "react-router";
import {
  FeaturedHero,
  type FeaturedHeroPoster,
  type FeaturedHeroStat,
} from "../../../components/featured-hero";
import { TmdbService } from "../../../services/tmdb";
import type { ListItemMetadata } from "../../../state/list";
import type { Ranking } from "../../../state/ranking";

/** Number of posters shown in the hero strip. */
const HERO_POSTER_COUNT = 5;

type FeaturedRankingHeroProps = {
  /** The ranking to spotlight */
  ranking: Ranking;
};

/**
 * Builds a stable key for a ranking metadata item.
 */
function getItemKey(item: ListItemMetadata): string {
  return item.mediaType === "tv" && item.seasonNumber !== undefined
    ? `${item.tmdbId}-${item.seasonNumber}`
    : `${item.tmdbId}`;
}

/**
 * FeaturedRankingHero component
 * Computes the top-ranked poster strip and counts for a single ranking and
 * renders it inside the shared FeaturedHero surface.
 */
export function FeaturedRankingHero({
  ranking,
}: FeaturedRankingHeroProps) {
  const navigate = useNavigate();

  /**
   * Ranked/unranked counts for the ranking.
   */
  const stats = useMemo(() => {
    const ranked = ranking.items.length;
    const unranked = ranking.unrankedItems?.length ?? 0;
    return {
      total: ranked + unranked,
      ranked,
      unranked,
    };
  }, [ranking.items.length, ranking.unrankedItems]);

  /**
   * Poster URLs for the hero strip: ranked items first (carrying their rank
   * number), then unranked items to fill remaining slots.
   */
  const posters = useMemo<FeaturedHeroPoster[]>(() => {
    const rankedPosters: FeaturedHeroPoster[] = ranking.items
      .filter(
        (item) => item.posterPath != null && item.posterPath.trim() !== ""
      )
      .slice(0, HERO_POSTER_COUNT)
      .map((item, index) => ({
        key: getItemKey(item),
        posterUrl: TmdbService.getImageUrl(item.posterPath),
        title: item.title,
        rank: index + 1,
      }))
      .filter((poster) => poster.posterUrl.trim() !== "");

    if (rankedPosters.length >= HERO_POSTER_COUNT) {
      return rankedPosters;
    }

    const remaining = HERO_POSTER_COUNT - rankedPosters.length;
    const unrankedPosters: FeaturedHeroPoster[] = (
      ranking.unrankedItems ?? []
    )
      .filter(
        (item) => item.posterPath != null && item.posterPath.trim() !== ""
      )
      .slice(0, remaining)
      .map((item) => ({
        key: getItemKey(item),
        posterUrl: TmdbService.getImageUrl(item.posterPath),
        title: item.title,
      }))
      .filter((poster) => poster.posterUrl.trim() !== "");

    return [...rankedPosters, ...unrankedPosters];
  }, [ranking.items, ranking.unrankedItems]);

  /**
   * Blurred backdrop URL derived from the first available poster.
   */
  const backdropUrl = useMemo(() => {
    const firstWithPoster = posters[0];
    return firstWithPoster ? firstWithPoster.posterUrl : "";
  }, [posters]);

  /**
   * Stat chips rendered under the hero title.
   */
  const heroStats = useMemo<FeaturedHeroStat[]>(() => {
    const chips: FeaturedHeroStat[] = [
      {
        key: "total",
        icon: "fas fa-film",
        label: `${stats.total} ${stats.total === 1 ? "title" : "titles"}`,
      },
    ];
    if (stats.ranked > 0) {
      chips.push({
        key: "ranked",
        icon: "fas fa-sort-numeric-down",
        label: `${stats.ranked} ranked`,
      });
    }
    if (stats.unranked > 0) {
      chips.push({
        key: "unranked",
        icon: "fas fa-grip-lines",
        label: `${stats.unranked} unranked`,
        variant: "warning",
      });
    }
    return chips;
  }, [stats]);

  return (
    <FeaturedHero
      eyebrow="Featured Ranking"
      title={ranking.name}
      backdropUrl={backdropUrl}
      posters={posters}
      stats={heroStats}
      ctaLabel="Open ranking"
      pinned={ranking.pinned ?? false}
      onOpen={() => navigate(`/rankings/${ranking.id}`)}
    />
  );
}

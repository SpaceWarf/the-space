import { useMemo } from "react";
import { useNavigate } from "react-router";
import {
  FeaturedHero,
  type FeaturedHeroPoster,
  type FeaturedHeroStat,
} from "../../../components/featured-hero";
import { ITEM_STATUS } from "../../../constants";
import { useLibraryItems } from "../../library";
import { TmdbService } from "../../../services/tmdb";
import type { List } from "../../../state/list";

/** Number of posters shown in the hero strip. */
const HERO_POSTER_COUNT = 5;

type FeaturedCollectionHeroProps = {
  /** The collection to spotlight */
  list: List;
};

/**
 * FeaturedCollectionHero component
 * Computes completion stats and preview posters for a single collection and
 * renders it inside the shared FeaturedHero surface.
 */
export function FeaturedCollectionHero({
  list,
}: FeaturedCollectionHeroProps) {
  const navigate = useNavigate();
  const { items } = useLibraryItems();

  /**
   * Library items that belong to this collection (matched by TMDB id).
   */
  const listItems = useMemo(() => {
    const listTmdbIds = new Set(list.items.map((item) => item.tmdbId));
    return items.filter((item) => listTmdbIds.has(item.tmdbId));
  }, [items, list.items]);

  /**
   * Watch-state statistics for the collection.
   */
  const stats = useMemo(() => {
    const watched = listItems.filter(
      (item) => item.status === ITEM_STATUS.WATCHED
    ).length;
    const watching = listItems.filter(
      (item) => item.status === ITEM_STATUS.WATCHING
    ).length;
    const completionPercentage =
      list.items.length > 0
        ? Math.round((watched / list.items.length) * 100)
        : 0;

    return {
      total: list.items.length,
      watched,
      watching,
      completionPercentage,
    };
  }, [listItems, list.items.length]);

  /**
   * Poster URLs for the hero strip (alphabetical, poster-bearing items only).
   */
  const posters = useMemo<FeaturedHeroPoster[]>(() => {
    return list.items
      .filter(
        (item) => item.posterPath != null && item.posterPath.trim() !== ""
      )
      .sort((a, b) => a.title.localeCompare(b.title))
      .slice(0, HERO_POSTER_COUNT)
      .map((item) => ({
        key:
          item.mediaType === "tv" && item.seasonNumber !== undefined
            ? `${item.tmdbId}-${item.seasonNumber}`
            : `${item.tmdbId}`,
        posterUrl: TmdbService.getImageUrl(item.posterPath),
        title: item.title,
      }))
      .filter((poster) => poster.posterUrl.trim() !== "");
  }, [list.items]);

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
    if (stats.watched > 0) {
      chips.push({
        key: "watched",
        icon: "fas fa-check",
        label: `${stats.watched} watched`,
        variant: "watched",
      });
    }
    if (stats.watching > 0) {
      chips.push({
        key: "watching",
        icon: "fas fa-play",
        label: `${stats.watching} watching`,
        variant: "watching",
      });
    }
    return chips;
  }, [stats]);

  return (
    <FeaturedHero
      eyebrow="Featured Collection"
      title={list.name}
      backdropUrl={backdropUrl}
      posters={posters}
      stats={heroStats}
      progress={stats.completionPercentage}
      progressLabel="watched"
      ctaLabel="Open collection"
      pinned={list.pinned ?? false}
      onOpen={() => navigate(`/collections/${list.id}`)}
    />
  );
}

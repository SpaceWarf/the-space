import { useMemo, useRef } from "react";
import type { Item } from "../../../state/item";
import type { Ranking } from "../../../state/ranking";
import "../styles/read-only-ranking-view.scss";
import { RankedSection } from "./RankedSection";
import { UnrankedSection } from "./UnrankedSection";

type ReadOnlyRankingViewProps = {
  ranking: Ranking;
  items: Item[];
  libraryItemsMap?: Map<string, Item>;
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv", seasonNumber?: number) => Promise<void>;
  senderName?: string;
};

/**
 * ReadOnlyRankingView component
 * Displays a ranking in read-only mode (for recipient's right side)
 * Uses the same RankedSection and UnrankedSection components for consistent styling
 */
export function ReadOnlyRankingView({
  ranking,
  items,
  libraryItemsMap,
  onAddToLibrary,
  senderName,
}: ReadOnlyRankingViewProps) {
  const unrankedDropZoneRef = useRef<HTMLDivElement>(null);

  /**
   * Gets ranking items in order
   */
  const rankingItems = useMemo(() => {
    // Create a map with composite keys for TV shows
    const itemMap = new Map<string, Item>();
    items.forEach((item) => {
      const key =
        item.mediaType === "tv" && item.seasonNumber !== undefined
          ? `${item.tmdbId}-${item.seasonNumber}`
          : `${item.tmdbId}`;
      itemMap.set(key, item);
    });

    return ranking.items.map((metadata) => {
      // Create lookup key matching the map key format
      const lookupKey =
        metadata.mediaType === "tv" && metadata.seasonNumber !== undefined
          ? `${metadata.tmdbId}-${metadata.seasonNumber}`
          : `${metadata.tmdbId}`;
      
      const item = itemMap.get(lookupKey);
      const itemId = item
        ? item.id
        : `ranking-item-${metadata.tmdbId}${metadata.seasonNumber !== undefined ? `-s${metadata.seasonNumber}` : ""}`;
      
      return {
        id: itemId,
        tmdbId: metadata.tmdbId,
        title: metadata.title,
        mediaType: metadata.mediaType,
        seasonNumber: metadata.seasonNumber,
        posterPath: metadata.posterPath,
        releaseDate: metadata.releaseDate,
        runtime: metadata.runtime,
        episodeRunTime: metadata.episodeRunTime,
        genres: metadata.genres,
        status: "to_watch" as const,
        voteAverage: metadata.voteAverage,
      };
    });
  }, [ranking, items]);

  /**
   * Gets unranked items
   */
  const unrankedItems = useMemo((): Item[] => {
    const unrankedMetadata = ranking.unrankedItems || [];
    
    // Create a map with composite keys for TV shows
    const itemMap = new Map<string, Item>();
    items.forEach((item) => {
      const key =
        item.mediaType === "tv" && item.seasonNumber !== undefined
          ? `${item.tmdbId}-${item.seasonNumber}`
          : `${item.tmdbId}`;
      itemMap.set(key, item);
    });

    const unranked = unrankedMetadata.map((metadata) => {
      // Create lookup key matching the map key format
      const lookupKey =
        metadata.mediaType === "tv" && metadata.seasonNumber !== undefined
          ? `${metadata.tmdbId}-${metadata.seasonNumber}`
          : `${metadata.tmdbId}`;
      
      const item = itemMap.get(lookupKey);
      return (
        item || {
          id: `ranking-item-${metadata.tmdbId}${metadata.seasonNumber !== undefined ? `-s${metadata.seasonNumber}` : ""}`,
          tmdbId: metadata.tmdbId,
          title: metadata.title,
          posterPath: metadata.posterPath,
          mediaType: metadata.mediaType,
          releaseDate: metadata.releaseDate,
          runtime: metadata.runtime,
          episodeRunTime: metadata.episodeRunTime,
          genres: metadata.genres,
          voteAverage: metadata.voteAverage ?? null,
          status: "to_watch" as const,
          userId: "",
          createdAt: new Date(),
          updatedAt: new Date(),
          deleted: false,
          plexId: null,
          radarrId: null,
          sonarrId: null,
          imdbId: null,
          backdropPath: null,
          overview: "",
          popularity: 0,
          voteCount: 0,
          tagline: null,
          trailer: null,
          externalIds: {},
          numberOfEpisodes: null,
          numberOfSeasons: null,
          firstAirDate: null,
          lastAirDate: null,
          episodeCount: null,
          seasonNumber: metadata.seasonNumber,
        }
      );
    });

    return unranked.sort((a, b) => a.title.localeCompare(b.title)) as Item[];
  }, [ranking, items]);

  return (
    <div className="read-only-ranking-view">
      {senderName && (
        <div className="read-only-ranking-view__header">
          <h2 className="read-only-ranking-view__title">
            {senderName}'s Ranking
          </h2>
        </div>
      )}
      <div className="read-only-ranking-view__content">
        <RankedSection
          rankingItems={rankingItems}
          items={items}
          ranking={ranking}
          draggedItemId={null}
          dragOverIndex={null}
          isDraggedFromUnranked={false}
          isDragging={false}
          isShared={true}
          libraryItemsMap={libraryItemsMap}
          onAddToLibrary={onAddToLibrary}
        />

        <UnrankedSection
          unrankedItems={unrankedItems}
          isDragging={false}
          isDraggedFromUnranked={false}
          isShared={true}
          libraryItemsMap={libraryItemsMap}
          onAddToLibrary={onAddToLibrary}
          unrankedDropZoneRef={unrankedDropZoneRef}
        />
      </div>
    </div>
  );
}

import { useMemo, useRef } from "react";
import type { Item } from "../../../state/item";
import type { Ranking } from "../../../state/ranking";
import "../styles/read-only-ranking-view.scss";
import { RankedSection } from "./RankedSection";
import { UnrankedSection } from "./UnrankedSection";

type ReadOnlyRankingViewProps = {
  ranking: Ranking;
  items: Item[];
  libraryItemsMap?: Map<number, Item>;
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv") => Promise<void>;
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
    const itemMap = new Map(items.map((item) => [item.tmdbId, item]));
    return ranking.items.map((metadata) => {
      const item = itemMap.get(metadata.tmdbId);
      return item
        ? { id: item.id, tmdbId: metadata.tmdbId, title: metadata.title }
        : {
            id: `ranking-item-${metadata.tmdbId}`,
            tmdbId: metadata.tmdbId,
            title: metadata.title,
          };
    });
  }, [ranking, items]);

  /**
   * Gets unranked items
   */
  const unrankedItems = useMemo((): Item[] => {
    const unrankedMetadata = ranking.unrankedItems || [];
    const itemMap = new Map(items.map((item) => [item.tmdbId, item]));
    const unranked = unrankedMetadata.map((metadata) => {
      const item = itemMap.get(metadata.tmdbId);
      return (
        item || {
          id: `ranking-item-${metadata.tmdbId}`,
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
          seasonNumber: null,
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

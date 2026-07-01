import { useContext, useMemo, useState } from "react";
import { Button } from "../../components/button";
import { EmptyState } from "../../components/empty-state";
import { EntityIndex } from "../../components/entity-index";
import {
  SegmentedControl,
  type SegmentedControlItem,
} from "../../components/segmented-control";
import { SortMenu, type SortOption } from "../../components/sort-menu";
import { DataContext } from "../../contexts/DataContext";
import { useLists } from "../../features/lists";
import {
  CreateRankingModal,
  DeleteRankingModal,
  RankingCard,
  ShareRankingModal,
  useRankings,
} from "../../features/rankings";
import { useSharedEntities, useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import type { Ranking } from "../../state/ranking";
import { PageWrapper } from "../page-wrapper";

/**
 * Segments for the Lists hub (Collections | Rankings).
 */
const LISTS_HUB_SEGMENTS: SegmentedControlItem[] = [
  { id: "collections", label: "Collections", to: "/collections", icon: "fas fa-list" },
  { id: "rankings", label: "Rankings", to: "/rankings", icon: "fas fa-ranking-star" },
];

/** Sort options for the rankings grid (applied after pinned-first). */
type RankingSort = "name" | "updated" | "size";
const RANKING_SORT_OPTIONS: SortOption<RankingSort>[] = [
  { id: "name", label: "Name (A-Z)" },
  { id: "updated", label: "Recently updated" },
  { id: "size", label: "Most items" },
];

/**
 * Rankings page component
 * Displays user's rankings in a responsive card grid
 */
export function Rankings() {
  const { userData, allUsers } = useContext(DataContext);
  const { rankings, refreshRankings } = useRankings();
  const { lists: collections } = useLists();
  const { acceptedShareRequests, sharedMap, shareCountMap } =
    useSharedEntities("ranking");
  const toast = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRanking, setEditingRanking] = useState<Ranking | null>(null);
  const [deleteRankingId, setDeleteRankingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState<RankingSort>("name");
  const [sharingRanking, setSharingRanking] = useState<Ranking | null>(null);

  /**
   * Handles creating a new ranking
   */
  const handleCreateRanking = async (name: string, listId?: string) => {
    if (!userData) {
      throw new Error("User not logged in");
    }

    let unrankedItems: Array<{ tmdbId: number; posterPath: string | null; title: string; mediaType: "movie" | "tv"; releaseDate: string | null; genres: Array<{ id: number; name: string }>; runtime?: number; episodeRunTime?: number[] }> = [];
    if (listId) {
      // Get collection from cache and populate unranked items with metadata
      const collection = collections.find((l) => l.id === listId);
      if (collection) {
        unrankedItems = collection.items;
      }
    }

    await FirestoreService.createRanking(userData.id, {
      name,
      items: [],
      unrankedItems,
      ...(listId && { listId }),
    });
    await refreshRankings();
  };

  /**
   * Handles editing a ranking name
   */
  const handleEditRanking = async (name: string) => {
    if (!editingRanking) {
      return;
    }
    await FirestoreService.updateRanking(editingRanking.id, { name });
    await refreshRankings();
    setEditingRanking(null);
  };

  /**
   * Handles toggling pin status of a ranking
   */
  const handleTogglePin = async (rankingId: string, pinned: boolean) => {
    try {
      await FirestoreService.updateRanking(rankingId, { pinned });
      await refreshRankings();
    } catch (error) {
      console.error("Failed to toggle pin:", error);
    }
  };

  /**
   * Handles deleting a ranking
   */
  const handleDeleteRanking = async () => {
    if (!deleteRankingId) {
      return;
    }
    try {
      setIsDeleting(true);
      await FirestoreService.deleteRanking(deleteRankingId);
      await refreshRankings();
      setDeleteRankingId(null);
    } catch (error) {
      console.error("Failed to delete ranking:", error);
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles sharing a ranking
   */
  const handleShare = (ranking: Ranking) => {
    setSharingRanking(ranking);
  };

  /**
   * Handles removing a shared ranking
   */
  const handleRemoveShared = async (rankingId: string) => {
    if (!userData) {
      return;
    }

    const sharedInfo = sharedMap.get(rankingId);
    if (!sharedInfo) {
      return;
    }

    try {
      const ranking = rankings.find((r) => r.id === rankingId);
      if (!ranking) {
        return;
      }

      // Find the share request
      const shareRequest = acceptedShareRequests.find(
        (req) => req.rankingId === rankingId && req.toUserId === userData.id
      );

      if (shareRequest) {
        await FirestoreService.unshareCollection(
          undefined,
          rankingId,
          shareRequest.fromUserId,
          userData.id
        );
        await refreshRankings();
        toast("Ranking removed from your rankings", "success");
      }
    } catch (error) {
      console.error("Failed to remove shared ranking:", error);
      toast("Failed to remove shared ranking", "error");
    }
  };

  /**
   * Handles share modal close
   */
  const handleShareClose = async () => {
    setSharingRanking(null);
    await refreshRankings();
  };

  /**
   * Gets the ranking being deleted
   */
  const getDeleteRanking = (): Ranking | null => {
    if (!deleteRankingId) {
      return null;
    }
    return rankings.find((ranking) => ranking.id === deleteRankingId) ?? null;
  };

  /**
   * Filters and sorts rankings
   */
  const filteredAndSortedRankings = useMemo(() => {
    return rankings
      .filter((ranking) => {
        // Filter out deleted rankings
        if (ranking.deleted) {
          return false;
        }
        // Filter out recipient rankings (rankings with a shared parent)
        if (ranking.parentRankingId) {
          return false;
        }
        // Filter by search query
        if (searchQuery.trim()) {
          return ranking.name
            .toLowerCase()
            .includes(searchQuery.toLowerCase().trim());
        }
        return true;
      })
      .sort((a, b) => {
        // Pinned rankings first
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        // Then by the selected sort option
        switch (sortOption) {
          case "updated":
            return b.updatedAt.getTime() - a.updatedAt.getTime();
          case "size":
            return (
              b.items.length +
              (b.unrankedItems?.length ?? 0) -
              (a.items.length + (a.unrankedItems?.length ?? 0))
            );
          case "name":
          default:
            return a.name.localeCompare(b.name);
        }
      });
  }, [rankings, searchQuery, sortOption]);

  return (
    <PageWrapper>
      <EntityIndex
        title="Lists"
        searchPlaceholder="Search rankings..."
        searchAriaLabel="Search rankings"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        createLabel="Create Ranking"
        createAriaLabel="Create new ranking"
        onCreate={() => setIsCreateModalOpen(true)}
        tabs={
          <SegmentedControl
            items={LISTS_HUB_SEGMENTS}
            activeId="rankings"
            ariaLabel="Lists views"
          />
        }
        toolbar={
          <SortMenu
            options={RANKING_SORT_OPTIONS}
            value={sortOption}
            onChange={setSortOption}
          />
        }
        items={filteredAndSortedRankings}
        renderCard={(ranking) => {
          const sharedInfo = sharedMap.get(ranking.id);
          const isShared = !!sharedInfo;
          const sharedBy = sharedInfo
            ? allUsers.find((u) => u.id === sharedInfo.sharedBy) || null
            : null;
          const shareCount = shareCountMap.get(ranking.id) || 0;
          const isOwned = ranking.userId === userData?.id && !isShared;

          return (
            <RankingCard
              key={ranking.id}
              ranking={ranking}
              onEdit={isOwned ? setEditingRanking : undefined}
              onDelete={isOwned ? setDeleteRankingId : undefined}
              onTogglePin={isOwned ? handleTogglePin : undefined}
              onShare={isOwned ? handleShare : undefined}
              onRemoveShared={isShared ? handleRemoveShared : undefined}
              isShared={isShared}
              sharedBy={sharedBy}
              shareCount={shareCount}
            />
          );
        }}
        emptyState={
          <EmptyState
            icon="fa-ranking-star"
            title={
              searchQuery ? "No rankings match your search" : "No rankings yet"
            }
            description={
              !searchQuery
                ? "Create your first ranking to start ordering your favorite items"
                : "Try adjusting your search query"
            }
            action={
              !searchQuery ? (
                <Button
                  onClick={() => setIsCreateModalOpen(true)}
                  variant="primary"
                >
                  <i className="fas fa-plus" aria-hidden="true" />
                  <span>Create Ranking</span>
                </Button>
              ) : undefined
            }
          />
        }
      />

      <CreateRankingModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={handleCreateRanking}
        collections={collections}
      />

      <CreateRankingModal
        isOpen={editingRanking !== null}
        onClose={() => setEditingRanking(null)}
        onCreate={handleEditRanking}
        initialName={editingRanking?.name || ""}
        isEditing={true}
      />

      <DeleteRankingModal
        isOpen={deleteRankingId !== null}
        rankingName={getDeleteRanking()?.name || "this ranking"}
        onClose={() => setDeleteRankingId(null)}
        onDelete={handleDeleteRanking}
        isDeleting={isDeleting}
      />

      {sharingRanking && (
        <ShareRankingModal
          isOpen={sharingRanking !== null}
          onClose={handleShareClose}
          ranking={sharingRanking}
        />
      )}
    </PageWrapper>
  );
}

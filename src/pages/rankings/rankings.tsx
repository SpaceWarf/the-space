import { useContext, useMemo, useState } from "react";
import { Button } from "../../components/button";
import { EmptyState } from "../../components/empty-state";
import { DataContext } from "../../contexts/DataContext";
import { useLists } from "../../features/lists";
import {
  CreateRankingModal,
  DeleteRankingModal,
  FeaturedRankingHero,
  RankingCard,
  ShareRankingModal,
  useRankings,
} from "../../features/rankings";
import { useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import type { Ranking } from "../../state/ranking";
import "./rankings.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Rankings page component
 * Displays user's rankings in a masonry layout
 */
export function Rankings() {
  const { userData, shareRequests, allUsers } = useContext(DataContext);
  const { rankings, refreshRankings } = useRankings();
  const { lists: collections } = useLists();
  const toast = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRanking, setEditingRanking] = useState<Ranking | null>(null);
  const [deleteRankingId, setDeleteRankingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sharingRanking, setSharingRanking] = useState<Ranking | null>(null);

  /**
   * Gets accepted share requests where current user is recipient
   */
  const acceptedShareRequests = useMemo(() => {
    if (!userData) {
      return [];
    }
    return shareRequests.filter(
      (req) =>
        req.status === "accepted" &&
        req.toUserId === userData.id &&
        !req.deleted
    );
  }, [shareRequests, userData]);

  /**
   * Creates a map of rankingId to share request info (for shared rankings)
   */
  const sharedRankingMap = useMemo(() => {
    const map = new Map<
      string,
      { shareRequestId: string; sharedBy: string }
    >();
    acceptedShareRequests.forEach((req) => {
      if (req.rankingId) {
        map.set(req.rankingId, {
          shareRequestId: req.id,
          sharedBy: req.fromUserId,
        });
      }
    });
    return map;
  }, [acceptedShareRequests]);

  /**
   * Creates a map of rankingId to share count (for owned rankings)
   * Counts both accepted and pending share requests
   */
  const shareCountMap = useMemo(() => {
    if (!userData) {
      return new Map<string, number>();
    }
    const map = new Map<string, number>();
    shareRequests
      .filter(
        (req) =>
          (req.status === "accepted" || req.status === "pending") &&
          req.fromUserId === userData.id &&
          req.rankingId &&
          !req.deleted
      )
      .forEach((req) => {
        if (req.rankingId) {
          const current = map.get(req.rankingId) || 0;
          map.set(req.rankingId, current + 1);
        }
      });
    return map;
  }, [shareRequests, userData]);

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

    const sharedInfo = sharedRankingMap.get(rankingId);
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
        // Then sort by name
        return a.name.localeCompare(b.name);
      });
  }, [rankings, searchQuery]);

  /**
   * Selects the ranking to spotlight in the featured hero.
   * Prefers a pinned ranking, otherwise the most recently updated one.
   * Recipient copies (parentRankingId) and deleted rankings are excluded.
   * Suppressed while a search query is active.
   */
  const featuredRanking = useMemo((): Ranking | null => {
    if (searchQuery.trim()) {
      return null;
    }
    const candidates = rankings.filter(
      (ranking) => !ranking.deleted && !ranking.parentRankingId
    );
    if (candidates.length === 0) {
      return null;
    }
    const pinned = candidates.filter((ranking) => ranking.pinned);
    const pool = pinned.length > 0 ? pinned : candidates;
    return (
      [...pool].sort(
        (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()
      )[0] ?? null
    );
  }, [rankings, searchQuery]);

  /**
   * Rankings rendered in the masonry grid (excludes the featured one).
   */
  const gridRankings = useMemo(() => {
    if (!featuredRanking) {
      return filteredAndSortedRankings;
    }
    return filteredAndSortedRankings.filter(
      (ranking) => ranking.id !== featuredRanking.id
    );
  }, [filteredAndSortedRankings, featuredRanking]);

  return (
    <PageWrapper>
      <div className="rankings">
        <div className="rankings__header">
          <h1 className="rankings__title">Rankings</h1>
          <div className="rankings__header-actions">
            <div className="rankings__search">
              <i className="fas fa-search rankings__search-icon" aria-hidden="true" />
              <input
                type="text"
                className="rankings__search-input"
                placeholder="Search rankings..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search rankings"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="rankings__search-clear"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  <i className="fas fa-times" aria-hidden="true" />
                </button>
              )}
            </div>
            <Button
              variant="primary"
              onClick={() => setIsCreateModalOpen(true)}
              icon={<i className="fas fa-plus" />}
              aria-label="Create new ranking"
            >
              Create Ranking
            </Button>
          </div>
        </div>

        {filteredAndSortedRankings.length > 0 ? (
          <>
            {featuredRanking && (
              <div className="rankings__featured">
                <FeaturedRankingHero ranking={featuredRanking} />
              </div>
            )}
            {gridRankings.length > 0 && (
              <div className="rankings__masonry">
                {gridRankings.map((ranking) => {
                  const sharedInfo = sharedRankingMap.get(ranking.id);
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
                      onRemoveShared={
                        isShared ? handleRemoveShared : undefined
                      }
                      isShared={isShared}
                      sharedBy={sharedBy}
                      shareCount={shareCount}
                    />
                  );
                })}
              </div>
            )}
          </>
        ) : (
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
        )}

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
      </div>
    </PageWrapper>
  );
}

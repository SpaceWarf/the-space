import { useContext, useMemo, useState } from "react";
import { Button } from "../../components/button";
import { ListCardSkeleton } from "../../components/skeleton";
import { EmptyState } from "../../components/empty-state";
import { UI_CONSTANTS } from "../../constants/ui";
import { DataContext } from "../../contexts/DataContext";
import { useLists } from "../../features/lists";
import {
  CreateRankingModal,
  DeleteRankingModal,
  RankingCard,
  useRankings,
} from "../../features/rankings";
import { FirestoreService } from "../../services/firestore";
import type { Ranking } from "../../state/ranking";
import "./rankings.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Rankings page component
 * Displays user's rankings in a masonry layout
 */
export function Rankings() {
  const { userData } = useContext(DataContext);
  const { rankings, loading, refreshRankings } = useRankings();
  const { lists: collections } = useLists();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRanking, setEditingRanking] = useState<Ranking | null>(null);
  const [deleteRankingId, setDeleteRankingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  /**
   * Handles creating a new ranking
   */
  const handleCreateRanking = async (name: string, listId?: string) => {
    if (!userData) {
      throw new Error("User not logged in");
    }

    let unrankedTmdbIds: number[] = [];
    if (listId) {
      // Get collection from cache and populate unranked items
      const collection = collections.find((l) => l.id === listId);
      if (collection) {
        unrankedTmdbIds = [...collection.tmdbIds];
      }
    }

    await FirestoreService.createRanking(userData.id, {
      name,
      tmdbIds: [],
      unrankedTmdbIds,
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

        {loading ? (
          <div className="rankings__masonry" aria-label="Loading rankings">
            {Array.from({ length: UI_CONSTANTS.SKELETON_LOADER_COUNT }).map((_, index) => (
              <ListCardSkeleton key={index} />
            ))}
          </div>
        ) : filteredAndSortedRankings.length > 0 ? (
          <div className="rankings__masonry">
            {filteredAndSortedRankings.map((ranking) => (
              <RankingCard
                key={ranking.id}
                ranking={ranking}
                onEdit={setEditingRanking}
                onDelete={setDeleteRankingId}
                onTogglePin={handleTogglePin}
              />
            ))}
          </div>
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
      </div>
    </PageWrapper>
  );
}

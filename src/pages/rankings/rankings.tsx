import { useContext, useMemo, useState } from "react";
import { Button } from "../../components/button";
import { Spinner } from "../../components/spinner/spinner";
import { AuthContext } from "../../contexts/AuthContext";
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
  const { user } = useContext(AuthContext);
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
    if (!user) {
      throw new Error("User not logged in");
    }

    let unrankedTmdbIds: number[] = [];
    if (listId) {
      // Get collection and populate unranked items
      const collection = await FirestoreService.getList(listId);
      if (collection) {
        unrankedTmdbIds = [...collection.tmdbIds];
      }
    }

    await FirestoreService.createRanking(user.uid, {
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

  if (loading) {
    return (
      <PageWrapper>
        <div className="rankings-loading">
          <Spinner size="large" text="Loading rankings..." centered />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="rankings">
        <div className="rankings__header">
          <h1 className="rankings__title">Rankings</h1>
          <div className="rankings__header-actions">
            <div className="rankings__search">
              <i className="fas fa-search rankings__search-icon" />
              <input
                type="text"
                className="rankings__search-input"
                placeholder="Search rankings..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="rankings__search-clear"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  <i className="fas fa-times" />
                </button>
              )}
            </div>
            <Button
              variant="primary"
              onClick={() => setIsCreateModalOpen(true)}
              icon={<i className="fas fa-plus" />}
            >
              Create Ranking
            </Button>
          </div>
        </div>

        {filteredAndSortedRankings.length > 0 ? (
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
          <div className="rankings__empty">
            <i className="fas fa-trophy rankings__empty-icon" />
            <p className="rankings__empty-text">
              {searchQuery ? "No rankings match your search" : "No rankings yet"}
            </p>
            {!searchQuery && (
              <p className="rankings__empty-subtext">
                Create your first ranking to start ordering your favorite items
              </p>
            )}
          </div>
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

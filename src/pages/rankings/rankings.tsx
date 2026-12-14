import { useContext, useMemo, useRef, useState } from "react";
import { Button } from "../../components/button";
import { EmptyState } from "../../components/empty-state";
import { EntityIndex } from "../../components/entity-index";
import { SortMenu } from "../../components/sort-menu";
import {
  SegmentedControl,
  type SegmentedControlItem,
} from "../../components/segmented-control";
import { DataContext } from "../../contexts/DataContext";
import { useLists } from "../../features/lists";
import {
  CreateRankingModal,
  DeleteRankingModal,
  RankingCard,
  ShareRankingModal,
  useRankings,
} from "../../features/rankings";
import {
  useEntityCrud,
  usePersistedState,
  useSharedEntities,
  useUrlSearchParam,
} from "../../hooks";
import type { ListItemMetadata } from "../../state/list";
import type { Ranking } from "../../state/ranking";
import type { User } from "../../state/user";
import { PageWrapper } from "../page-wrapper";

/**
 * Segments for the Lists hub (Collections | Rankings).
 */
const LISTS_HUB_SEGMENTS: SegmentedControlItem[] = [
  { id: "collections", label: "Collections", to: "/collections", icon: "fas fa-list" },
  { id: "rankings", label: "Rankings", to: "/rankings", icon: "fas fa-ranking-star" },
];

/**
 * Hub sort modes: the default (pinned first, then alphabetical) and pure
 * recency (updatedAt desc). Persisted per hub under its own localStorage key.
 */
type HubSortMode = "name" | "updated";

/**
 * Hub sort menu options (shared shape with the Library's SortMenu).
 */
const HUB_SORT_OPTIONS: { id: HubSortMode; label: string }[] = [
  { id: "name", label: "Name" },
  { id: "updated", label: "Recently updated" },
];

/**
 * localStorage key persisting the rankings hub's sort choice.
 */
const SORT_STORAGE_KEY = "space.rankings.sort";

/**
 * Compares two hub entities for the active sort mode: pinned-first +
 * alphabetical for "name", pure recency (updatedAt desc, name tiebreak) for
 * "updated". Shared shape with the collections hub's comparator.
 *
 * @param a - The first entity (List or Ranking)
 * @param b - The second entity (List or Ranking)
 * @param sortMode - The active sort mode
 * @returns The comparator result
 */
function compareHubEntities(
  a: { pinned?: boolean; name: string; updatedAt: Date },
  b: { pinned?: boolean; name: string; updatedAt: Date },
  sortMode: HubSortMode
): number {
  if (sortMode === "updated") {
    const recency = b.updatedAt.getTime() - a.updatedAt.getTime();
    return recency !== 0 ? recency : a.name.localeCompare(b.name);
  }
  // Pinned first, then alphabetical by name
  if (a.pinned && !b.pinned) return -1;
  if (!a.pinned && b.pinned) return 1;
  return a.name.localeCompare(b.name);
}

/**
 * Rankings page component
 * Displays user's rankings in a responsive card grid
 */
export function Rankings() {
  const { userData, allUsers } = useContext(DataContext);
  const { rankings, refreshRankings } = useRankings();
  const { lists: collections } = useLists();
  const { sharedMap, shareCountMap } = useSharedEntities("ranking");
  const crud = useEntityCrud({
    kind: "ranking",
    userData,
    allUsers,
    refreshEntities: refreshRankings,
  });
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRanking, setEditingRanking] = useState<Ranking | null>(null);
  const [deleteRankingId, setDeleteRankingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [sharedUsers, setSharedUsers] = useState<User[]>([]);
  const [sharedWithLoading, setSharedWithLoading] = useState(false);
  // Guards against a stale share-recipient fetch resolving after the delete
  // modal has moved on (017). A ref, not state: the promise callback must
  // read the latest value, and state closures go stale.
  const deleteRequestIdRef = useRef(0);
  const [searchQuery, setSearchQuery] = useUrlSearchParam("search");
  const [sortMode, setSortMode] = usePersistedState<HubSortMode>(
    SORT_STORAGE_KEY,
    "name"
  );
  const [sharingRanking, setSharingRanking] = useState<Ranking | null>(null);

  /**
   * Normalizes the persisted sort value: an unknown/legacy value falls back to
   * the default instead of leaving the sort menu blank.
   */
  const effectiveSortMode: HubSortMode =
    sortMode === "updated" ? "updated" : "name";

  /**
   * Handles creating a new ranking. When linked to a collection, the
   * collection's items seed the ranking's unranked items.
   */
  const handleCreateRanking = async (name: string, listId?: string) => {
    let unrankedItems: ListItemMetadata[] = [];
    if (listId) {
      // Get collection from cache and populate unranked items with metadata
      const collection = collections.find((l) => l.id === listId);
      if (collection) {
        unrankedItems = collection.items;
      }
    }
    await crud.create(name, listId ? { listId, unrankedItems } : undefined);
  };

  /**
   * Handles editing a ranking name
   */
  const handleEditRanking = async (name: string) => {
    if (!editingRanking) {
      return;
    }
    await crud.rename(editingRanking.id, name);
    setEditingRanking(null);
  };

  /**
   * Handles opening the delete modal: opens immediately and resolves share
   * recipients in the background, so the click never looks dead (017).
   */
  const handleDeleteClick = (rankingId: string) => {
    deleteRequestIdRef.current += 1;
    const requestId = deleteRequestIdRef.current;
    setDeleteRankingId(rankingId);
    setSharedUsers([]);
    setSharedWithLoading(true);
    crud.getSharedWith(rankingId).then((recipients) => {
      // Drop the result if the modal has moved on (closed or re-targeted).
      if (deleteRequestIdRef.current === requestId) {
        setSharedUsers(recipients);
        setSharedWithLoading(false);
      }
    });
  };

  /**
   * Closes the delete modal and invalidates any in-flight recipient fetch.
   */
  const handleCloseDeleteModal = () => {
    deleteRequestIdRef.current += 1;
    setDeleteRankingId(null);
    setSharedUsers([]);
    setSharedWithLoading(false);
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
      await crud.remove(deleteRankingId);
      handleCloseDeleteModal();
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
  const handleRemoveShared = crud.removeShared;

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
   * Filters and sorts rankings. Search matches the ranking name. Recipient
   * copies (rankings with a `parentRankingId`) are included: they surface as
   * their own cards, distinguished by a "from <owner>" chip (022).
   */
  const filteredAndSortedRankings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return rankings
      .filter((ranking) => {
        // Filter out deleted rankings
        if (ranking.deleted) {
          return false;
        }
        // Filter by search query
        if (query) {
          return ranking.name.toLowerCase().includes(query);
        }
        return true;
      })
      .sort((a, b) => compareHubEntities(a, b, effectiveSortMode));
  }, [rankings, searchQuery, effectiveSortMode]);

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
            options={HUB_SORT_OPTIONS}
            value={effectiveSortMode}
            onChange={setSortMode}
          />
        }
        items={filteredAndSortedRankings}
        gridKey={effectiveSortMode}
        renderCard={(ranking) => {
          const sharedInfo = sharedMap.get(ranking.id);
          const isShared = !!sharedInfo;
          const sharedBy = sharedInfo
            ? allUsers.find((u) => u.id === sharedInfo.sharedBy) || null
            : null;
          const shareCount = shareCountMap.get(ranking.id) || 0;

          // Recipient copies (rankings with a parentRankingId) surface as their
          // own cards with a "from <sender>" chip. The sender is resolved
          // through the accepted share request for the PARENT ranking (022).
          const originLabel = ranking.parentRankingId
            ? (() => {
                const parentShare = sharedMap.get(ranking.parentRankingId);
                const sender = parentShare
                  ? allUsers.find((u) => u.id === parentShare.sharedBy)
                  : undefined;
                return sender ? `from ${sender.name}` : "shared";
              })()
            : undefined;

          // RankingCard gates the owned actions on its internal isOwned check,
          // so the callbacks are passed unconditionally.
          return (
            <RankingCard
              key={ranking.id}
              ranking={ranking}
              onEdit={setEditingRanking}
              onDelete={handleDeleteClick}
              onTogglePin={crud.togglePin}
              onShare={handleShare}
              onRemoveShared={handleRemoveShared}
              isShared={isShared}
              sharedBy={sharedBy}
              shareCount={shareCount}
              originLabel={originLabel}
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
        onClose={handleCloseDeleteModal}
        onDelete={handleDeleteRanking}
        isDeleting={isDeleting}
        sharedWith={sharedUsers}
        sharedWithLoading={sharedWithLoading}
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
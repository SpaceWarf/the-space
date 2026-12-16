import { useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { EmptyState } from "../../components/empty-state";
import { Button } from "../../components/button";
import { Skeleton } from "../../components/skeleton";
import { DataContext } from "../../contexts/DataContext";
import { HomeSections, HomeStats } from "../../features/home";
import { useLibraryItems } from "../../features/library";
import { CreateListModal, DeleteListModal, ShareListModal, useLists } from "../../features/lists";
import {
  CreateRankingModal,
  DeleteRankingModal,
  ShareRankingModal,
  useRankings,
} from "../../features/rankings";
import {
  useEntityCrud,
  useItemMembership,
  useSharedEntities,
  useToast,
  useDeleteItem,
} from "../../hooks";
import { ITEM_STATUS } from "../../constants";
import { ROUTES } from "../../constants";
import type { List } from "../../state/list";
import type { Ranking } from "../../state/ranking";
import "./home.scss";
import { PageWrapper } from "../page-wrapper";

/** Maximum number of items the Currently Watching row displays on Home */
const CURRENTLY_WATCHING_LIMIT = 10;

/** Maximum number of items the Recently Added row displays on Home */
const RECENTLY_ADDED_LIMIT = 25;

/**
 * Home page component
 * Displays currently watching shows and recently added items
 */
export function Home() {
  const navigate = useNavigate();
  const { items, refreshItems } = useLibraryItems();
  const { lists, refreshLists } = useLists();
  const { rankings, refreshRankings } = useRankings();
  const toast = useToast();
  const {
    userData,
    seerrMedia,
    seerrError,
    allUsers,
    refreshMedia,
    itemsLoaded,
  } = useContext(DataContext);
  const {
    deleteItemId,
    deleteLockCount,
    isAdminLocked,
    isDeleting,
    getDeleteItem,
    getDeleteItemTitle,
    getDeleteItemHasFiles,
    handleDeleteClick,
    handleDeleteFiles,
    handleDeleteFromLibrary,
    handleDeleteBoth,
    handleClose: handleDeleteClose,
  } = useDeleteItem({
    items,
    seerrMedia,
    seerrError,
    refreshItems,
    refreshMedia,
    toast,
  });

  const [editingCollection, setEditingCollection] = useState<List | null>(null);
  const [deleteCollectionId, setDeleteCollectionId] = useState<string | null>(null);
  const [isDeletingCollection, setIsDeletingCollection] = useState(false);
  const [editingRanking, setEditingRanking] = useState<Ranking | null>(null);
  const [deleteRankingId, setDeleteRankingId] = useState<string | null>(null);
  const [isDeletingRanking, setIsDeletingRanking] = useState(false);
  const [sharingList, setSharingList] = useState<List | null>(null);
  const [sharingRanking, setSharingRanking] = useState<Ranking | null>(null);

  // Collection share info (same shape as the rankings wiring below).
  const { sharedMap: sharedListMap, shareCountMap: listShareCountMap } =
    useSharedEntities("list");

  // Ranking share info (mirrors the collection sharing wiring so pinned ranking
  // cards expose the same actions as the rankings listing page).
  const {
    sharedMap: sharedRankingMap,
    shareCountMap: rankingShareCountMap,
  } = useSharedEntities("ranking");

  /**
   * Gets currently watching items (TV series only, sorted by updatedAt).
   * The row displays at most CURRENTLY_WATCHING_LIMIT items; the uncapped
   * length feeds the "X of Y" truncation badge.
   */
  const currentlyWatchingAll = useMemo(() => {
    return [...items]
      .filter((item) => item.status === "watching" && item.mediaType === "tv")
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }, [items]);

  /**
   * Gets the most recently added items (regardless of date, sorted by creation
   * date, most recent first). The row displays at most
   * RECENTLY_ADDED_LIMIT items; the uncapped length feeds the "X of Y"
   * truncation badge.
   */
  const recentlyAddedAll = useMemo(() => {
    return [...items].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }, [items]);

  /**
   * Gets all lists with share information
   */
  const listsWithShareInfo = useMemo(() => {
    if (!userData) {
      return lists;
    }
    return lists.map((list) => {
      const sharedInfo = sharedListMap.get(list.id);
      const isShared = sharedInfo !== undefined;
      const sharedBy = isShared
        ? allUsers.find((u) => u.id === sharedInfo.sharedBy) || null
        : null;
      const shareCount = listShareCountMap.get(list.id) || 0;

      return { ...list, isShared, sharedBy, shareCount };
    });
  }, [lists, userData, sharedListMap, listShareCountMap, allUsers]);

  /**
   * Gets pinned collections with share information
   */
  const pinnedCollections = useMemo(() => {
    return listsWithShareInfo.filter((list) => list.pinned && !list.deleted);
  }, [listsWithShareInfo]);

  /**
   * Gets all rankings with share information.
   */
  const rankingsWithShareInfo = useMemo(() => {
    if (!userData) {
      return rankings;
    }
    return rankings.map((ranking) => {
      const sharedInfo = sharedRankingMap.get(ranking.id);
      const isShared = sharedInfo !== undefined;
      const sharedBy = isShared
        ? allUsers.find((u) => u.id === sharedInfo.sharedBy) || null
        : null;
      const shareCount = rankingShareCountMap.get(ranking.id) || 0;
      return { ...ranking, isShared, sharedBy, shareCount };
    });
  }, [rankings, userData, sharedRankingMap, rankingShareCountMap, allUsers]);

  /**
   * Gets pinned rankings with share information.
   */
  const pinnedRankings = useMemo(() => {
    return rankingsWithShareInfo.filter(
      (ranking) => ranking.pinned && !ranking.deleted
    );
  }, [rankingsWithShareInfo]);


  // Item membership handlers (status, add/remove from collections and
  // rankings) live in the shared hook so every page behaves identically.
  const {
    handleStatusChange,
    addLibraryItemToList: handleAddToList,
    removeLibraryItemFromList: handleRemoveFromList,
    addLibraryItemToRanking: handleAddToRanking,
    removeLibraryItemFromRanking: handleRemoveFromRanking,
  } = useItemMembership({
    items,
    userData,
    refreshItems,
    refreshLists,
    refreshRankings,
  });

  // Collection/ranking CRUD + remove-shared, standardized on
  // ErrorHandler.handle + toast.
  const collectionCrud = useEntityCrud({
    kind: "list",
    userData,
    allUsers,
    refreshEntities: refreshLists,
  });
  const rankingCrud = useEntityCrud({
    kind: "ranking",
    userData,
    allUsers,
    refreshEntities: refreshRankings,
  });

  /**
   * Handles editing a collection name (and optional description)
   */
  const handleEditCollection = async (name: string, description?: string) => {
    if (!editingCollection) {
      return;
    }
    await collectionCrud.rename(editingCollection.id, name, description);
    setEditingCollection(null);
  };

  /**
   * Handles deleting a collection
   */
  const handleDeleteCollection = async () => {
    if (!deleteCollectionId) {
      return;
    }
    try {
      setIsDeletingCollection(true);
      await collectionCrud.remove(deleteCollectionId);
      setDeleteCollectionId(null);
    } finally {
      setIsDeletingCollection(false);
    }
  };

  /**
   * Handles editing a ranking name
   */
  const handleEditRanking = async (name: string) => {
    if (!editingRanking) {
      return;
    }
    await rankingCrud.rename(editingRanking.id, name);
    setEditingRanking(null);
  };

  /**
   * Handles deleting a ranking
   */
  const handleDeleteRanking = async () => {
    if (!deleteRankingId) {
      return;
    }
    try {
      setIsDeletingRanking(true);
      await rankingCrud.remove(deleteRankingId);
      setDeleteRankingId(null);
    } finally {
      setIsDeletingRanking(false);
    }
  };

  /**
   * Handles sharing a list
   */
  const handleShare = (list: List) => {
    setSharingList(list);
  };

  /**
   * Handles closing the share modal
   */
  const handleShareClose = async () => {
    setSharingList(null);
    await refreshLists();
  };

  /**
   * Handles removing a shared list (delegates to the shared CRUD hook)
   */
  const handleRemoveShared = collectionCrud.removeShared;

  /**
   * Handles sharing a ranking
   */
  const handleShareRanking = (ranking: Ranking) => {
    setSharingRanking(ranking);
  };

  /**
   * Handles closing the ranking share modal
   */
  const handleShareRankingClose = async () => {
    setSharingRanking(null);
    await refreshRankings();
  };

  /**
   * Handles removing a shared ranking (delegates to the shared CRUD hook)
   */
  const handleRemoveSharedRanking = rankingCrud.removeShared;

  /**
   * Toggles the pin flag of a collection (delegates to the shared CRUD hook)
   */
  const handleTogglePinCollection = collectionCrud.togglePin;

  /**
   * Toggles the pin flag of a ranking (delegates to the shared CRUD hook)
   */
  const handleTogglePinRanking = rankingCrud.togglePin;

  /**
   * Navigate to the library with "watching" filter (Currently Watching → View All).
   */
  const handleNavigateWatching = () => {
    navigate(`${ROUTES.LIBRARY}?status=${ITEM_STATUS.WATCHING}`);
  };

  /**
   * Navigate to the library (Recently Added → View All) with sort set to
   * Added Date (Newest), overriding any previously saved sort preference.
   */
  const handleNavigateRecentlyAdded = () => {
    navigate(`${ROUTES.LIBRARY}?sort=added_date_desc`);
  };

  return (
    <PageWrapper>
      <div className="home">
        <h1 className="home__title">Welcome Back</h1>
        {!itemsLoaded ? (
          <div className="home__skeleton-rows">
            <div className="home__skeleton-row">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} height="280px" />
              ))}
            </div>
            <div className="home__skeleton-row">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} height="280px" />
              ))}
            </div>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon="fa-film"
            title="Your library is empty"
            description="Discover movies and TV shows to add to your collection."
            action={
              <Button variant="primary" to="/discover">
                <i className="fas fa-compass" aria-hidden="true" /> Discover
              </Button>
            }
            secondaryAction={
              <Button variant="secondary" onClick={() => navigate(ROUTES.LIBRARY)}>
                <i className="fas fa-plus" aria-hidden="true" />
                <span>Add manually</span>
              </Button>
            }
          />
        ) : (
          <>
            <HomeStats items={items} />
            <HomeSections
              currentlyWatching={currentlyWatchingAll.slice(
                0,
                CURRENTLY_WATCHING_LIMIT
              )}
              currentlyWatchingTotal={currentlyWatchingAll.length}
              recentlyAdded={recentlyAddedAll.slice(0, RECENTLY_ADDED_LIMIT)}
              collections={listsWithShareInfo}
              items={items}
              pinnedCollections={pinnedCollections}
              pinnedRankings={pinnedRankings}
              onStatusChange={handleStatusChange}
              onDelete={handleDeleteClick}
              lists={lists}
              onAddToList={handleAddToList}
              onRemoveFromList={handleRemoveFromList}
              rankings={rankings}
              onAddToRanking={handleAddToRanking}
              onRemoveFromRanking={handleRemoveFromRanking}
              onEditCollection={setEditingCollection}
              onDeleteCollection={setDeleteCollectionId}
              onTogglePinCollection={handleTogglePinCollection}
              onShareCollection={handleShare}
              onRemoveSharedCollection={handleRemoveShared}
              onEditRanking={setEditingRanking}
              onDeleteRanking={setDeleteRankingId}
              onTogglePinRanking={handleTogglePinRanking}
              onShareRanking={handleShareRanking}
              onRemoveSharedRanking={handleRemoveSharedRanking}
              onNavigateWatching={handleNavigateWatching}
              onNavigateRecentlyAdded={handleNavigateRecentlyAdded}
            />
          </>
        )}
        <DeleteConfirmModal
          isOpen={deleteItemId !== null}
          itemTitle={getDeleteItemTitle()}
          hasDownloadedFiles={getDeleteItemHasFiles()}
          deleteLockCount={deleteLockCount}
          isAdminLocked={isAdminLocked}
          itemStatus={getDeleteItem()?.status}
          itemTmdbId={getDeleteItem()?.tmdbId}
          userItems={items}
          itemMediaType={getDeleteItem()?.mediaType}
          itemSeasonNumber={getDeleteItem()?.seasonNumber}
          onClose={handleDeleteClose}
          onDeleteFiles={handleDeleteFiles}
          onDeleteFromLibrary={handleDeleteFromLibrary}
          onDeleteBoth={handleDeleteBoth}
          isDeleting={isDeleting}
        />

        <CreateListModal
          isOpen={editingCollection !== null}
          onClose={() => setEditingCollection(null)}
          onCreate={handleEditCollection}
          initialName={editingCollection?.name || ""}
          initialDescription={editingCollection?.description ?? ""}
          isEditing={true}
        />

        <DeleteListModal
          isOpen={deleteCollectionId !== null}
          listName={
            lists.find((list) => list.id === deleteCollectionId)?.name ||
            "this collection"
          }
          onClose={() => setDeleteCollectionId(null)}
          onDelete={handleDeleteCollection}
          isDeleting={isDeletingCollection}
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
          rankingName={
            rankings.find((ranking) => ranking.id === deleteRankingId)?.name ||
            "this ranking"
          }
          onClose={() => setDeleteRankingId(null)}
          onDelete={handleDeleteRanking}
          isDeleting={isDeletingRanking}
        />

        {sharingList && (
          <ShareListModal
            isOpen={sharingList !== null}
            onClose={handleShareClose}
            list={sharingList}
            onShare={handleShareClose}
          />
        )}

        {sharingRanking && (
          <ShareRankingModal
            isOpen={sharingRanking !== null}
            onClose={handleShareRankingClose}
            ranking={sharingRanking}
          />
        )}
      </div>
    </PageWrapper>
  );
}

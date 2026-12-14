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
import {
  CreateListModal,
  DeleteListModal,
  ListCard,
  ShareListModal,
  useLists,
} from "../../features/lists";
import {
  useEntityCrud,
  usePersistedState,
  useSharedEntities,
  useUrlSearchParam,
} from "../../hooks";
import type { List } from "../../state/list";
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
 * recency (017). Persisted per hub under its own localStorage key.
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
 * localStorage key persisting the collections hub's sort choice.
 */
const SORT_STORAGE_KEY = "space.collections.sort";

/**
 * Compares two hub entities for the active sort mode: pinned-first +
 * alphabetical for "name", pure recency (updatedAt desc, name tiebreak) for
 * "updated". Shared by the collections and rankings hubs.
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
 * Lists page component
 * Displays user's collections in a responsive card grid
 */
export function Lists() {
  const { userData, allUsers } = useContext(DataContext);
  const { lists, refreshLists } = useLists();
  const { sharedMap, shareCountMap } = useSharedEntities("list");
  const crud = useEntityCrud({
    kind: "list",
    userData,
    allUsers,
    refreshEntities: refreshLists,
  });
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<List | null>(null);
  const [deleteListId, setDeleteListId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [sharedUsers, setSharedUsers] = useState<User[]>([]);
  const [sharedWithLoading, setSharedWithLoading] = useState(false);
  // Guards against a stale share-recipient fetch resolving after the delete
  // modal has moved on to another entity (017). A ref, not state: the
  // promise callback must read the latest value, and state closures go stale.
  const deleteRequestIdRef = useRef(0);
  const [searchQuery, setSearchQuery] = useUrlSearchParam("search");
  const [sortMode, setSortMode] = usePersistedState<HubSortMode>(
    SORT_STORAGE_KEY,
    "name"
  );
  const [sharingList, setSharingList] = useState<List | null>(null);

  /**
   * Normalizes the persisted sort value: an unknown/legacy value falls back to
   * the default instead of leaving the sort menu blank.
   */
  const effectiveSortMode: HubSortMode =
    sortMode === "updated" ? "updated" : "name";

  /**
   * Handles creating a new list
   */
  const handleCreateList = async (name: string, description?: string) => {
    await crud.create(name, description !== undefined ? { description } : undefined);
  };

  /**
   * Handles editing a list name (and optional description)
   */
  const handleEditList = async (name: string, description?: string) => {
    if (!editingList) {
      return;
    }
    await crud.rename(editingList.id, name, description);
    setEditingList(null);
  };

  /**
   * Handles opening the delete modal: opens immediately and resolves share
   * recipients in the background, so the click never looks dead (017).
   */
  const handleDeleteClick = (listId: string) => {
    deleteRequestIdRef.current += 1;
    const requestId = deleteRequestIdRef.current;
    setDeleteListId(listId);
    setSharedUsers([]);
    setSharedWithLoading(true);
    crud.getSharedWith(listId).then((recipients) => {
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
    setDeleteListId(null);
    setSharedUsers([]);
    setSharedWithLoading(false);
  };

  /**
   * Handles deleting a list
   */
  const handleDeleteList = async () => {
    if (!deleteListId) {
      return;
    }
    try {
      setIsDeleting(true);
      await crud.remove(deleteListId);
      handleCloseDeleteModal();
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles sharing a list
   */
  const handleShare = (list: List) => {
    setSharingList(list);
  };

  /**
   * Handles removing a shared list
   */
  const handleRemoveShared = crud.removeShared;

  /**
   * Handles share modal close
   */
  const handleShareClose = async () => {
    setSharingList(null);
    await refreshLists();
  };

  /**
   * Gets the list being deleted
   */
  const getDeleteList = (): List | null => {
    if (!deleteListId) {
      return null;
    }
    return lists.find((list) => list.id === deleteListId) ?? null;
  };

  /**
   * Filters and sorts lists. Search matches the collection name and the titles
   * of the items inside it (an item-title hit surfaces its collection, 017).
   */
  const filteredAndSortedLists = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return lists
      .filter((list) => {
        // Filter out deleted lists
        if (list.deleted) {
          return false;
        }
        // Filter by search query: collection name, description, or any
        // contained item title (an item-title hit surfaces its collection).
        if (query) {
          return (
            list.name.toLowerCase().includes(query) ||
            (list.description ?? "").toLowerCase().includes(query) ||
            list.items.some((entry) =>
              entry.title.toLowerCase().includes(query)
            )
          );
        }
        return true;
      })
      .sort((a, b) => compareHubEntities(a, b, effectiveSortMode));
  }, [lists, searchQuery, effectiveSortMode]);

  return (
    <PageWrapper>
      <EntityIndex
        title="Lists"
        searchPlaceholder="Search collections..."
        searchAriaLabel="Search collections"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        createLabel="Create Collection"
        createAriaLabel="Create new collection"
        onCreate={() => setIsCreateModalOpen(true)}
        tabs={
          <SegmentedControl
            items={LISTS_HUB_SEGMENTS}
            activeId="collections"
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
        items={filteredAndSortedLists}
        gridKey={effectiveSortMode}
        renderCard={(list) => {
          const sharedInfo = sharedMap.get(list.id);
          const isShared = sharedInfo !== undefined;
          const sharedBy = isShared
            ? allUsers.find((u) => u.id === sharedInfo.sharedBy) || null
            : null;
          const shareCount = shareCountMap.get(list.id) || 0;

          // ListCard gates the owned actions on its internal isOwned check, so
          // the callbacks are passed unconditionally.
          return (
            <ListCard
              key={list.id}
              list={list}
              onEdit={setEditingList}
              onDelete={handleDeleteClick}
              onTogglePin={crud.togglePin}
              onShare={handleShare}
              onRemoveShared={handleRemoveShared}
              isShared={isShared}
              sharedBy={sharedBy}
              shareCount={shareCount}
            />
          );
        }}
        emptyState={
          <EmptyState
            icon="fa-list"
            title={searchQuery ? "No collections found" : "No collections yet"}
            description={
              searchQuery
                ? "Try adjusting your search query"
                : "Create your first collection to start organizing your library"
            }
            action={
              !searchQuery ? (
                <Button
                  onClick={() => setIsCreateModalOpen(true)}
                  variant="primary"
                >
                  <i className="fas fa-plus" aria-hidden="true" />
                  <span>Create Collection</span>
                </Button>
              ) : undefined
            }
          />
        }
      />

      <CreateListModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={handleCreateList}
      />

      <CreateListModal
        isOpen={editingList !== null}
        onClose={() => setEditingList(null)}
        onCreate={handleEditList}
        initialName={editingList?.name || ""}
        initialDescription={editingList?.description ?? ""}
        isEditing={true}
      />

      <DeleteListModal
        isOpen={deleteListId !== null}
        listName={getDeleteList()?.name || "this collection"}
        onClose={handleCloseDeleteModal}
        onDelete={handleDeleteList}
        isDeleting={isDeleting}
        sharedWith={sharedUsers}
        sharedWithLoading={sharedWithLoading}
      />

      {sharingList && (
        <ShareListModal
          isOpen={sharingList !== null}
          onClose={handleShareClose}
          list={sharingList}
          onShare={handleShareClose}
        />
      )}
    </PageWrapper>
  );
}
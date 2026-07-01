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
import {
  CreateListModal,
  DeleteListModal,
  ListCard,
  ShareListModal,
  useLists,
} from "../../features/lists";
import { useSharedEntities, useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import type { List } from "../../state/list";
import type { User } from "../../state/user";
import { ErrorHandler } from "../../utils/errorHandler";
import { PageWrapper } from "../page-wrapper";

/**
 * Segments for the Lists hub (Collections | Rankings).
 */
const LISTS_HUB_SEGMENTS: SegmentedControlItem[] = [
  { id: "collections", label: "Collections", to: "/collections", icon: "fas fa-list" },
  { id: "rankings", label: "Rankings", to: "/rankings", icon: "fas fa-ranking-star" },
];

/** Sort options for the collections grid (applied after pinned-first). */
type CollectionSort = "name" | "updated" | "size";
const COLLECTION_SORT_OPTIONS: SortOption<CollectionSort>[] = [
  { id: "name", label: "Name (A-Z)" },
  { id: "updated", label: "Recently updated" },
  { id: "size", label: "Most items" },
];

/**
 * Lists page component
 * Displays user's collections in a responsive card grid
 */
export function Lists() {
  const { userData, allUsers } = useContext(DataContext);
  const { lists, refreshLists } = useLists();
  const { acceptedShareRequests, sharedMap, shareCountMap } =
    useSharedEntities("list");
  const toast = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<List | null>(null);
  const [deleteListId, setDeleteListId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [sharedUsers, setSharedUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState<CollectionSort>("name");
  const [sharingList, setSharingList] = useState<List | null>(null);

  /**
   * Handles creating a new list
   */
  const handleCreateList = async (name: string) => {
    if (!userData) {
      throw new Error("User not logged in");
    }
    await FirestoreService.createList(userData.id, { name, items: [] });
    await refreshLists();
  };

  /**
   * Handles editing a list name
   */
  const handleEditList = async (name: string) => {
    if (!editingList) {
      return;
    }
    await FirestoreService.updateList(editingList.id, { name });
    await refreshLists();
    setEditingList(null);
  };

  /**
   * Handles toggling pin status of a list
   */
  const handleTogglePin = async (listId: string, pinned: boolean) => {
    try {
      await FirestoreService.updateList(listId, { pinned });
      await refreshLists();
    } catch (error) {
      console.error("Failed to toggle pin:", error);
    }
  };

  /**
   * Handles opening delete modal - fetches share information
   */
  const handleDeleteClick = async (listId: string) => {
    if (!userData) {
      return;
    }
    try {
      // Fetch share requests for this list
      const shareRequests = await FirestoreService.getShareRequestsByListId(listId);
      // Filter to only accepted/pending requests where current user is the sender
      const relevantRequests = shareRequests.filter(
        (req) => req.fromUserId === userData.id && (req.status === "accepted" || req.status === "pending")
      );
      // Get unique recipient user IDs
      const recipientIds = new Set(relevantRequests.map((req) => req.toUserId));
      // Get user objects
      const recipients = allUsers.filter((user) => recipientIds.has(user.id));
      setSharedUsers(recipients);
      setDeleteListId(listId);
    } catch (error) {
      ErrorHandler.handle(error, "Get Share Requests");
      // Still open modal even if fetching shares fails
      setSharedUsers([]);
      setDeleteListId(listId);
    }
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
      await FirestoreService.deleteList(deleteListId);
      await refreshLists();
      setDeleteListId(null);
      setSharedUsers([]);
    } catch (error) {
      console.error("Failed to delete list:", error);
      throw error;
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
  const handleRemoveShared = async (listId: string) => {
    if (!userData) {
      return;
    }

    const sharedInfo = sharedMap.get(listId);
    if (!sharedInfo) {
      return;
    }

    try {
      const list = lists.find((l) => l.id === listId);
      if (!list) {
        return;
      }

      // Find the share request
      const shareRequest = acceptedShareRequests.find(
        (req) => req.listId === listId && req.toUserId === userData.id
      );

      if (shareRequest) {
        await FirestoreService.unshareCollection(
          listId,
          undefined,
          shareRequest.fromUserId,
          userData.id
        );
        await refreshLists();
        toast("Collection removed from your collections", "success");
      }
    } catch (error) {
      console.error("Failed to remove shared list:", error);
      toast("Failed to remove shared collection", "error");
    }
  };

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
   * Filters and sorts lists
   */
  const filteredAndSortedLists = useMemo(() => {
    return lists
      .filter((list) => {
        // Filter out deleted lists
        if (list.deleted) {
          return false;
        }
        // Filter by search query
        if (searchQuery.trim()) {
          return list.name
            .toLowerCase()
            .includes(searchQuery.toLowerCase().trim());
        }
        return true;
      })
      .sort((a, b) => {
        // Pinned lists first
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        // Then by the selected sort option
        switch (sortOption) {
          case "updated":
            return b.updatedAt.getTime() - a.updatedAt.getTime();
          case "size":
            return b.items.length - a.items.length;
          case "name":
          default:
            return a.name.localeCompare(b.name);
        }
      });
  }, [lists, searchQuery, sortOption]);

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
            options={COLLECTION_SORT_OPTIONS}
            value={sortOption}
            onChange={setSortOption}
          />
        }
        items={filteredAndSortedLists}
        renderCard={(list) => {
          const sharedInfo = sharedMap.get(list.id);
          const isShared = sharedInfo !== undefined;
          const sharedBy = isShared
            ? allUsers.find((u) => u.id === sharedInfo.sharedBy) || null
            : null;
          const shareCount = shareCountMap.get(list.id) || 0;
          const isOwned = !isShared && list.userId === userData?.id;

          return (
            <ListCard
              key={list.id}
              list={list}
              {...(isOwned && {
                onEdit: setEditingList,
                onDelete: handleDeleteClick,
                onTogglePin: handleTogglePin,
                onShare: handleShare,
              })}
              {...(isShared && {
                onRemoveShared: handleRemoveShared,
              })}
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
        isEditing={true}
      />

      <DeleteListModal
        isOpen={deleteListId !== null}
        listName={getDeleteList()?.name || "this collection"}
        onClose={() => {
          setDeleteListId(null);
          setSharedUsers([]);
        }}
        onDelete={handleDeleteList}
        isDeleting={isDeleting}
        sharedWith={sharedUsers}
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

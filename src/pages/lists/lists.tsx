import { useContext, useMemo, useState } from "react";
import { Button } from "../../components/button";
import { EmptyState } from "../../components/empty-state";
import { DataContext } from "../../contexts/DataContext";
import {
  CreateListModal,
  DeleteListModal,
  FeaturedCollectionHero,
  ListCard,
  ShareListModal,
  useLists,
} from "../../features/lists";
import { FirestoreService } from "../../services/firestore";
import type { List } from "../../state/list";
import type { User } from "../../state/user";
import { ErrorHandler } from "../../utils/errorHandler";
import { useToast } from "../../hooks";
import "./lists.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Lists page component
 * Displays user's lists in a masonry layout
 */
export function Lists() {
  const { userData, shareRequests, allUsers } = useContext(DataContext);
  const { lists, refreshLists } = useLists();
  const toast = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<List | null>(null);
  const [deleteListId, setDeleteListId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [sharedUsers, setSharedUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sharingList, setSharingList] = useState<List | null>(null);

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
   * Creates a map of listId to share request info (for shared lists)
   */
  const sharedListMap = useMemo(() => {
    const map = new Map<
      string,
      { shareRequestId: string; sharedBy: string }
    >();
    acceptedShareRequests.forEach((req) => {
      if (req.listId) {
        map.set(req.listId, {
          shareRequestId: req.id,
          sharedBy: req.fromUserId,
        });
      }
    });
    return map;
  }, [acceptedShareRequests]);

  /**
   * Creates a map of listId to share count (for owned lists)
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
          req.listId &&
          !req.deleted
      )
      .forEach((req) => {
        if (req.listId) {
          const current = map.get(req.listId) || 0;
          map.set(req.listId, current + 1);
        }
      });
    return map;
  }, [shareRequests, userData]);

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

    const sharedInfo = sharedListMap.get(listId);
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
        // Then sort by name
        return a.name.localeCompare(b.name);
      });
  }, [lists, searchQuery]);

  /**
   * Selects the collection to spotlight in the featured hero.
   * Prefers a pinned collection, otherwise the most recently updated one.
   * Suppressed while a search query is active.
   */
  const featuredList = useMemo((): List | null => {
    if (searchQuery.trim()) {
      return null;
    }
    const candidates = lists.filter((list) => !list.deleted);
    if (candidates.length === 0) {
      return null;
    }
    const pinned = candidates.filter((list) => list.pinned);
    const pool = pinned.length > 0 ? pinned : candidates;
    return (
      [...pool].sort(
        (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()
      )[0] ?? null
    );
  }, [lists, searchQuery]);

  /**
   * Collections rendered in the masonry grid (excludes the featured one).
   */
  const gridLists = useMemo(() => {
    if (!featuredList) {
      return filteredAndSortedLists;
    }
    return filteredAndSortedLists.filter((list) => list.id !== featuredList.id);
  }, [filteredAndSortedLists, featuredList]);

  return (
    <PageWrapper>
      <div className="lists">
        <div className="lists__header">
          <h1 className="lists__title">Collections</h1>
          <div className="lists__header-actions">
            <div className="lists__search">
              <i className="fas fa-search lists__search-icon" aria-hidden="true" />
              <input
                type="text"
                className="lists__search-input"
                placeholder="Search collections..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search collections"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="lists__search-clear"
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
              aria-label="Create new collection"
            >
              Create Collection
            </Button>
          </div>
        </div>

        {filteredAndSortedLists.length > 0 ? (
          <>
            {featuredList && (
              <div className="lists__featured">
                <FeaturedCollectionHero list={featuredList} />
              </div>
            )}
            {gridLists.length > 0 && (
              <div className="lists__masonry">
                {gridLists.map((list) => {
                  const sharedInfo = sharedListMap.get(list.id);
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
                })}
              </div>
            )}
          </>
        ) : (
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
        )}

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
      </div>
    </PageWrapper>
  );
}

import { useContext, useMemo, useState } from "react";
import { Button } from "../../components/button";
import { ListCardSkeleton } from "../../components/skeleton";
import { EmptyState } from "../../components/empty-state";
import { UI_CONSTANTS } from "../../constants/ui";
import { DataContext } from "../../contexts/DataContext";
import {
  CreateListModal,
  DeleteListModal,
  ListCard,
  useLists,
} from "../../features/lists";
import { FirestoreService } from "../../services/firestore";
import type { List } from "../../state/list";
import "./lists.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Lists page component
 * Displays user's lists in a masonry layout
 */
export function Lists() {
  const { userData } = useContext(DataContext);
  const { lists, loading, refreshLists } = useLists();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<List | null>(null);
  const [deleteListId, setDeleteListId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  /**
   * Handles creating a new list
   */
  const handleCreateList = async (name: string) => {
    if (!userData) {
      throw new Error("User not logged in");
    }
    await FirestoreService.createList(userData.id, { name, tmdbIds: [] });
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
    } catch (error) {
      console.error("Failed to delete list:", error);
      throw error;
    } finally {
      setIsDeleting(false);
    }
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

        {loading ? (
          <div className="lists__masonry" aria-label="Loading collections">
            {Array.from({ length: UI_CONSTANTS.SKELETON_LOADER_COUNT }).map((_, index) => (
              <ListCardSkeleton key={index} />
            ))}
          </div>
        ) : filteredAndSortedLists.length > 0 ? (
          <div className="lists__masonry">
            {filteredAndSortedLists.map((list) => (
                <ListCard
                  key={list.id}
                  list={list}
                  onEdit={setEditingList}
                  onDelete={setDeleteListId}
                  onTogglePin={handleTogglePin}
                />
              ))}
          </div>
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
          onClose={() => setDeleteListId(null)}
          onDelete={handleDeleteList}
          isDeleting={isDeleting}
        />
      </div>
    </PageWrapper>
  );
}

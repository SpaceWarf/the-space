import { useContext, useState } from "react";
import { Button } from "../../components/button";
import { Spinner } from "../../components/spinner/spinner";
import { AuthContext } from "../../contexts/AuthContext";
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
  const { user } = useContext(AuthContext);
  const { lists, loading, refreshLists } = useLists();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<List | null>(null);
  const [deleteListId, setDeleteListId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  /**
   * Handles creating a new list
   */
  const handleCreateList = async (name: string) => {
    if (!user) {
      throw new Error("User not logged in");
    }
    await FirestoreService.createList(user.uid, { name, tmdbIds: [] });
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

  if (loading) {
    return (
      <PageWrapper>
        <div className="lists-loading">
          <Spinner size="large" text="Loading lists..." centered />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="lists">
        <div className="lists__header">
          <h1 className="lists__title">Collections</h1>
          <Button
            variant="primary"
            onClick={() => setIsCreateModalOpen(true)}
            icon={<i className="fas fa-plus" />}
          >
            Create Collection
          </Button>
        </div>

        {lists.length > 0 ? (
          <div className="lists__masonry">
            {lists
              .sort((a, b) => {
                // Pinned lists first
                if (a.pinned && !b.pinned) return -1;
                if (!a.pinned && b.pinned) return 1;
                // Then sort by name
                return a.name.localeCompare(b.name);
              })
              .map((list) => (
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
          <div className="lists__empty">
            <i className="fas fa-list lists__empty-icon" />
            <p className="lists__empty-text">No collections yet</p>
            <p className="lists__empty-subtext">
              Create your first collection to start organizing your library
            </p>
          </div>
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

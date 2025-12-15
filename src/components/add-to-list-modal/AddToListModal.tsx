import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "../../hooks";
import { Spinner } from "../spinner/spinner";
import type { Item } from "../../state/item";
import type { List } from "../../state/list";
import "./add-to-list-modal.scss";

type AddToListModalProps = {
  isOpen: boolean;
  onClose: () => void;
  item: Item;
  lists: List[];
  loading?: boolean;
  onAddToList: (listId: string, itemId: string) => Promise<void>;
};

/**
 * AddToListModal component
 * Modal for adding an existing library item to a list
 */
export function AddToListModal({
  isOpen,
  onClose,
  item,
  lists,
  loading = false,
  onAddToList,
}: AddToListModalProps) {
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Lock body scroll when modal is open
  useBodyScrollLock(isOpen);

  /**
   * Resets the modal state when it closes
   */
  useEffect(() => {
    if (!isOpen) {
      setSelectedListId(null);
      setError(null);
      setIsAdding(false);
      setSearchQuery("");
    }
  }, [isOpen]);

  /**
   * Autofocus search input when modal opens
   */
  useEffect(() => {
    if (isOpen && !loading && lists.length > 0 && searchInputRef.current) {
      // Small delay to ensure the input is rendered
      const timeoutId = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timeoutId);
    }
  }, [isOpen, loading, lists.length]);

  /**
   * Handles adding item to selected list
   */
  const handleAdd = async () => {
    if (!selectedListId) {
      return;
    }

    try {
      setIsAdding(true);
      setError(null);

      const selectedList = lists.find((list) => list.id === selectedListId);
      if (!selectedList) {
        throw new Error("Selected list not found");
      }

      // Check if this exact item (tmdbId + seasonNumber) is already in the list
      const isAlreadyInList = selectedList.items.some((listItem) => {
        if (listItem.tmdbId !== item.tmdbId) {
          return false;
        }
        // For movies, tmdbId match is sufficient
        if (item.mediaType === "movie") {
          return true;
        }
        // For TV shows, must also match seasonNumber
        const listItemSeason = listItem.seasonNumber;
        const itemSeason = item.seasonNumber;
        
        // If both are undefined, they match (whole show)
        if (listItemSeason === undefined && itemSeason === undefined) {
          return true;
        }
        
        // If one is undefined and the other isn't, they don't match
        if (listItemSeason === undefined || itemSeason === undefined) {
          return false;
        }
        
        // Both have seasonNumber, compare them
        return listItemSeason === itemSeason;
      });

      if (isAlreadyInList) {
        setError("This item is already in the list");
        setIsAdding(false);
        return;
      }

      // Add item to list
      await onAddToList(selectedListId, item.id);

      onClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to add item to list";
      setError(errorMessage);
      console.error("Failed to add item to list:", err);
    } finally {
      setIsAdding(false);
    }
  };

  // Separate lists into available and already containing the item
  // Check by tmdbId and seasonNumber for TV shows
  const isItemInList = (list: List): boolean => {
    return list.items.some((listItem) => {
      if (listItem.tmdbId !== item.tmdbId) {
        return false;
      }
      // For movies, tmdbId match is sufficient
      if (item.mediaType === "movie") {
        return true;
      }
      // For TV shows, must also match seasonNumber
      const listItemSeason = listItem.seasonNumber;
      const itemSeason = item.seasonNumber;
      
      // If both are undefined, they match (whole show)
      if (listItemSeason === undefined && itemSeason === undefined) {
        return true;
      }
      
      // If one is undefined and the other isn't, they don't match
      if (listItemSeason === undefined || itemSeason === undefined) {
        return false;
      }
      
      // Both have seasonNumber, compare them
      return listItemSeason === itemSeason;
    });
  };

  /**
   * Computed lists separated by whether they contain the item, then filtered by search
   */
  const { availableLists, listsWithItem } = useMemo(() => {
    const allAvailable = lists.filter((list) => !isItemInList(list));
    const allWithItem = lists.filter((list) => isItemInList(list));

    // Filter by search query if provided
    if (!searchQuery.trim()) {
      return {
        availableLists: allAvailable,
        listsWithItem: allWithItem,
      };
    }

    const query = searchQuery.trim().toLowerCase();
    return {
      availableLists: allAvailable.filter((list) =>
        list.name.toLowerCase().includes(query)
      ),
      listsWithItem: allWithItem.filter((list) =>
        list.name.toLowerCase().includes(query)
      ),
    };
  }, [lists, item.tmdbId, item.mediaType, item.seasonNumber, searchQuery]);

  /**
   * Clears selection if selected list is filtered out by search
   */
  useEffect(() => {
    if (selectedListId) {
      const allFilteredLists = [...availableLists, ...listsWithItem];
      const isSelectedListVisible = allFilteredLists.some(
        (list) => list.id === selectedListId
      );
      if (!isSelectedListVisible) {
        setSelectedListId(null);
      }
    }
  }, [searchQuery, availableLists, listsWithItem, selectedListId]);

  if (!isOpen) {
    return null;
  }

  /**
   * Handles overlay click to close modal
   */
  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only close if clicking directly on the overlay, not on the content
    if (e.target === e.currentTarget) {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  const modalContent = (
    <div className="add-to-list-modal" onClick={handleOverlayClick}>
      <div
        className="add-to-list-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="add-to-list-modal__header">
          <h2 className="add-to-list-modal__title">Add to Collection</h2>
          <button
            type="button"
            className="add-to-list-modal__close"
            onClick={onClose}
            disabled={isAdding}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <div className="add-to-list-modal__body">
          <p className="add-to-list-modal__item-title">
            Adding: <strong>{item.title}</strong>
          </p>

          {error && (
            <div className="add-to-list-modal__error" role="alert">
              {error}
            </div>
          )}

          {!loading && lists.length > 0 && (
            <div className="add-to-list-modal__search">
              <input
                ref={searchInputRef}
                type="text"
                className="add-to-list-modal__search-input input-primary"
                placeholder="Search collections..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                disabled={isAdding}
                aria-label="Search collections"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="add-to-list-modal__search-clear"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  title="Clear search"
                >
                  <i className="fas fa-times" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {loading ? (
            <div className="add-to-list-modal__loading">
              <Spinner size="small" text="Loading collections..." />
            </div>
          ) : lists.length === 0 ? (
            <div className="add-to-list-modal__empty">
              <p>No collections available. Create a collection first.</p>
            </div>
          ) : availableLists.length === 0 && listsWithItem.length === 0 ? (
            <div className="add-to-list-modal__empty">
              <p>No collections match your search.</p>
            </div>
          ) : (
            <div className="add-to-list-modal__lists">
              {listsWithItem.length > 0 && (
                <>
                  {listsWithItem.map((list) => (
                    <label
                      key={list.id}
                      className="add-to-list-modal__list-option add-to-list-modal__list-option--disabled"
                    >
                      <input
                        type="radio"
                        name="list"
                        value={list.id}
                        disabled={true}
                      />
                      <div className="add-to-list-modal__list-info">
                        <span className="add-to-list-modal__list-name">
                          {list.name}
                        </span>
                        {list.pinned && (
                          <i
                            className="fas fa-thumbtack"
                            title="Pinned"
                            aria-label="Pinned"
                          />
                        )}
                        <span className="add-to-list-modal__list-count">
                          {list.items.length} item{list.items.length !== 1 ? "s" : ""}
                        </span>
                        <span className="add-to-list-modal__already-in">
                          Already in collection
                        </span>
                      </div>
                    </label>
                  ))}
                </>
              )}
              {availableLists.length > 0 && listsWithItem.length > 0 && (
                <div className="add-to-list-modal__divider" />
              )}
              {availableLists.length > 0 && (
                <>
                  {availableLists.map((list) => (
                    <label
                      key={list.id}
                      className={`add-to-list-modal__list-option ${
                        selectedListId === list.id
                          ? "add-to-list-modal__list-option--selected"
                          : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name="list"
                        value={list.id}
                        checked={selectedListId === list.id}
                        onChange={() => setSelectedListId(list.id)}
                        disabled={isAdding}
                      />
                      <div className="add-to-list-modal__list-info">
                        <span className="add-to-list-modal__list-name">
                          {list.name}
                        </span>
                        <span className="add-to-list-modal__list-count">
                          {list.items.length} item{list.items.length !== 1 ? "s" : ""}
                        </span>
                      </div>
                    </label>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        <div className="add-to-list-modal__actions">
          <button
            type="button"
            className="add-to-list-modal__cancel"
            onClick={onClose}
            disabled={isAdding}
          >
            Cancel
          </button>
          <button
            type="button"
            className="add-to-list-modal__add"
            onClick={handleAdd}
            disabled={!selectedListId || isAdding || loading}
          >
            {isAdding ? "Adding..." : "Add to Collection"}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}


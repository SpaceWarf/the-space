import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "../../hooks";
import { Spinner } from "../spinner/spinner";
import type { Item } from "../../state/item";
import { listItemMatchesItem, type List } from "../../state/list";
import "./add-to-list-modal.scss";

type AddToListModalProps = {
  isOpen: boolean;
  onClose: () => void;
  item: Item;
  lists: List[];
  loading?: boolean;
  onAddToList: (listId: string, itemId: string) => Promise<void>;
  onRemoveFromList?: (listId: string, itemId: string) => Promise<void>;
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
  onRemoveFromList,
}: AddToListModalProps) {
  const [membershipOverrides, setMembershipOverrides] = useState<
    Map<string, boolean>
  >(new Map());
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Lock body scroll when modal is open
  useBodyScrollLock(isOpen);

  /**
   * Whether a list's stored metadata represents the item being edited.
   * Movies match on tmdbId alone; TV series must also match the seasonNumber.
   */
  const isItemInList = (list: List): boolean =>
    list.items.some((listItem) => listItemMatchesItem(listItem, item));

  /**
   * Desired membership for a list: the user's override if they have toggled
   * it, otherwise the list's actual membership. Deriving the default from
   * actual membership keeps already-in lists checked even if the lists finish
   * loading after the modal opened.
   */
  const isListChecked = (list: List): boolean => {
    const override = membershipOverrides.get(list.id);
    return override !== undefined ? override : isItemInList(list);
  };

  /**
   * Resets the modal state when it closes
   */
  useEffect(() => {
    if (!isOpen) {
      setMembershipOverrides(new Map());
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
   * Toggles a list between checked (desired member) and unchecked (desired
   * non-member)
   */
  const handleToggleList = (list: List) => {
    setMembershipOverrides((prev) => {
      const next = new Map(prev);
      const currentOverride = next.get(list.id);
      const currentlyChecked =
        currentOverride !== undefined ? currentOverride : isItemInList(list);
      next.set(list.id, !currentlyChecked);
      return next;
    });
  };

  /**
   * The diff between desired membership (checked) and actual membership:
   * the lists to add the item to and the lists to remove it from on save.
   */
  const listsToAdd = lists.filter(
    (list) => isListChecked(list) && !isItemInList(list)
  );
  const listsToRemove = onRemoveFromList
    ? lists.filter((list) => !isListChecked(list) && isItemInList(list))
    : [];
  const hasPendingChanges = listsToAdd.length > 0 || listsToRemove.length > 0;

  /**
   * Saves the current selection: adds the item to checked lists it is not in
   * yet, and removes it from unchecked lists it is already in.
   */
  const handleSave = async () => {
    if (!hasPendingChanges) {
      return;
    }

    try {
      setIsAdding(true);
      setError(null);

      // Remove from unchecked lists first, then add to newly checked ones
      for (const list of listsToRemove) {
        await onRemoveFromList?.(list.id, item.id);
      }
      for (const list of listsToAdd) {
        await onAddToList(list.id, item.id);
      }

      onClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to update collections";
      setError(errorMessage);
      console.error("Failed to update collections:", err);
    } finally {
      setIsAdding(false);
    }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lists, item.tmdbId, item.mediaType, item.seasonNumber, searchQuery]);

  /**
   * Note: Multi-select preserves selection even when search filters hide some lists.
   * Users can search, select lists, clear search, and their selection is preserved.
   */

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
                  {listsWithItem.map((list) => {
                    const isChecked = isListChecked(list);
                    const canDeselect = !!onRemoveFromList;
                    return (
                      <label
                        key={list.id}
                        className={`add-to-list-modal__list-option ${
                          !isChecked && canDeselect
                            ? "add-to-list-modal__list-option--deselected"
                            : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleList(list)}
                          disabled={isAdding || !canDeselect}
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
                            {isChecked ? "In collection" : "Will be removed on save"}
                          </span>
                        </div>
                      </label>
                    );
                  })}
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
                        isListChecked(list)
                          ? "add-to-list-modal__list-option--selected"
                          : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isListChecked(list)}
                        onChange={() => handleToggleList(list)}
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
            onClick={handleSave}
            disabled={!hasPendingChanges || isAdding || loading}
          >
            {isAdding ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}


import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "../../hooks";
import { Spinner } from "../spinner/spinner";
import type { Item } from "../../state/item";
import { listItemMatchesItem } from "../../state/list";
import type { Ranking } from "../../state/ranking";
import "./add-to-ranking-modal.scss";

type AddToRankingModalProps = {
  isOpen: boolean;
  onClose: () => void;
  item: Item;
  rankings: Ranking[];
  loading?: boolean;
  onAddToRanking: (rankingId: string, itemId: string) => Promise<void>;
  onRemoveFromRanking?: (rankingId: string, itemId: string) => Promise<void>;
};

/**
 * AddToRankingModal component
 * Modal for adding an existing library item to one or more rankings.
 * Mirrors the AddToListModal multi-select pattern: checkboxes default to the
 * item's actual membership, and saving applies the diff (adds checked, removes
 * de-checked).
 */
export function AddToRankingModal({
  isOpen,
  onClose,
  item,
  rankings,
  loading = false,
  onAddToRanking,
  onRemoveFromRanking,
}: AddToRankingModalProps) {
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
   * Whether a ranking's stored metadata represents the item being edited.
   * Membership spans both the ranked and unranked arrays: movies match on
   * tmdbId alone; TV series must also match the seasonNumber.
   */
  const isItemInRanking = (ranking: Ranking): boolean =>
    (ranking.items || []).some((rankedItem) =>
      listItemMatchesItem(rankedItem, item)
    ) ||
    (ranking.unrankedItems || []).some((unrankedItem) =>
      listItemMatchesItem(unrankedItem, item)
    );

  /**
   * Desired membership for a ranking: the user's override if they have toggled
   * it, otherwise the ranking's actual membership. Deriving the default from
   * actual membership keeps already-in rankings checked even if the rankings
   * finish loading after the modal opened.
   */
  const isRankingChecked = (ranking: Ranking): boolean => {
    const override = membershipOverrides.get(ranking.id);
    return override !== undefined ? override : isItemInRanking(ranking);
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
    if (isOpen && !loading && rankings.length > 0 && searchInputRef.current) {
      // Small delay to ensure the input is rendered
      const timeoutId = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timeoutId);
    }
  }, [isOpen, loading, rankings.length]);

  /**
   * Toggles a ranking between checked (desired member) and unchecked (desired
   * non-member)
   */
  const handleToggleRanking = (ranking: Ranking) => {
    setMembershipOverrides((prev) => {
      const next = new Map(prev);
      const currentOverride = next.get(ranking.id);
      const currentlyChecked =
        currentOverride !== undefined ? currentOverride : isItemInRanking(ranking);
      next.set(ranking.id, !currentlyChecked);
      return next;
    });
  };

  /**
   * The diff between desired membership (checked) and actual membership:
   * the rankings to add the item to and the rankings to remove it from on save.
   */
  const rankingsToAdd = rankings.filter(
    (ranking) => isRankingChecked(ranking) && !isItemInRanking(ranking)
  );
  const rankingsToRemove = onRemoveFromRanking
    ? rankings.filter(
        (ranking) => !isRankingChecked(ranking) && isItemInRanking(ranking)
      )
    : [];
  const hasPendingChanges =
    rankingsToAdd.length > 0 || rankingsToRemove.length > 0;

  /**
   * Saves the current selection: adds the item to checked rankings it is not in
   * yet, and removes it from unchecked rankings it is already in.
   */
  const handleSave = async () => {
    if (!hasPendingChanges) {
      return;
    }

    try {
      setIsAdding(true);
      setError(null);

      // Remove from unchecked rankings first, then add to newly checked ones
      for (const ranking of rankingsToRemove) {
        await onRemoveFromRanking?.(ranking.id, item.id);
      }
      for (const ranking of rankingsToAdd) {
        await onAddToRanking(ranking.id, item.id);
      }

      onClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to update rankings";
      setError(errorMessage);
      console.error("Failed to update rankings:", err);
    } finally {
      setIsAdding(false);
    }
  };

  /**
   * Computed rankings separated by whether they contain the item, then filtered
   * by search
   */
  const { availableRankings, rankingsWithItem } = useMemo(() => {
    const allAvailable = rankings.filter(
      (ranking) => !isItemInRanking(ranking)
    );
    const allWithItem = rankings.filter((ranking) => isItemInRanking(ranking));

    // Filter by search query if provided
    if (!searchQuery.trim()) {
      return {
        availableRankings: allAvailable,
        rankingsWithItem: allWithItem,
      };
    }

    const query = searchQuery.trim().toLowerCase();
    return {
      availableRankings: allAvailable.filter((ranking) =>
        ranking.name.toLowerCase().includes(query)
      ),
      rankingsWithItem: allWithItem.filter((ranking) =>
        ranking.name.toLowerCase().includes(query)
      ),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rankings, item.tmdbId, item.mediaType, item.seasonNumber, searchQuery]);

  /**
   * Note: Multi-select preserves selection even when search filters hide some
   * rankings. Users can search, select rankings, clear search, and their
   * selection is preserved.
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
    <div className="add-to-ranking-modal" onClick={handleOverlayClick}>
      <div
        className="add-to-ranking-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="add-to-ranking-modal__header">
          <h2 className="add-to-ranking-modal__title">Add to Ranking</h2>
          <button
            type="button"
            className="add-to-ranking-modal__close"
            onClick={onClose}
            disabled={isAdding}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <div className="add-to-ranking-modal__body">
          <p className="add-to-ranking-modal__item-title">
            Adding: <strong>{item.title}</strong>
          </p>

          {error && (
            <div className="add-to-ranking-modal__error" role="alert">
              {error}
            </div>
          )}

          {!loading && rankings.length > 0 && (
            <div className="add-to-ranking-modal__search">
              <input
                ref={searchInputRef}
                type="text"
                className="add-to-ranking-modal__search-input input-primary"
                placeholder="Search rankings..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                disabled={isAdding}
                aria-label="Search rankings"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="add-to-ranking-modal__search-clear"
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
            <div className="add-to-ranking-modal__loading">
              <Spinner size="small" text="Loading rankings..." />
            </div>
          ) : rankings.length === 0 ? (
            <div className="add-to-ranking-modal__empty">
              <p>No rankings available. Create a ranking first.</p>
            </div>
          ) : availableRankings.length === 0 &&
            rankingsWithItem.length === 0 ? (
            <div className="add-to-ranking-modal__empty">
              <p>No rankings match your search.</p>
            </div>
          ) : (
            <div className="add-to-ranking-modal__rankings">
              {rankingsWithItem.length > 0 && (
                <>
                  {rankingsWithItem.map((ranking) => {
                    const isChecked = isRankingChecked(ranking);
                    const canDeselect = !!onRemoveFromRanking;
                    return (
                      <label
                        key={ranking.id}
                        className={`add-to-ranking-modal__ranking-option ${
                          !isChecked && canDeselect
                            ? "add-to-ranking-modal__ranking-option--deselected"
                            : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleRanking(ranking)}
                          disabled={isAdding || !canDeselect}
                        />
                        <div className="add-to-ranking-modal__ranking-info">
                          <span className="add-to-ranking-modal__ranking-name">
                            {ranking.name}
                          </span>
                          {ranking.pinned && (
                            <i
                              className="fas fa-thumbtack"
                              title="Pinned"
                              aria-label="Pinned"
                            />
                          )}
                          <span className="add-to-ranking-modal__ranking-count">
                            {(ranking.items || []).length +
                              (ranking.unrankedItems || []).length}{" "}
                            item{(ranking.items || []).length +
                              (ranking.unrankedItems || []).length !==
                              1
                              ? "s"
                              : ""}
                          </span>
                          <span className="add-to-ranking-modal__already-in">
                            {isChecked
                              ? "In ranking"
                              : "Will be removed on save"}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </>
              )}
              {availableRankings.length > 0 && rankingsWithItem.length > 0 && (
                <div className="add-to-ranking-modal__divider" />
              )}
              {availableRankings.length > 0 && (
                <>
                  {availableRankings.map((ranking) => (
                    <label
                      key={ranking.id}
                      className={`add-to-ranking-modal__ranking-option ${
                        isRankingChecked(ranking)
                          ? "add-to-ranking-modal__ranking-option--selected"
                          : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isRankingChecked(ranking)}
                        onChange={() => handleToggleRanking(ranking)}
                        disabled={isAdding}
                      />
                      <div className="add-to-ranking-modal__ranking-info">
                        <span className="add-to-ranking-modal__ranking-name">
                          {ranking.name}
                        </span>
                        <span className="add-to-ranking-modal__ranking-count">
                          {(ranking.items || []).length +
                            (ranking.unrankedItems || []).length}{" "}
                          item{(ranking.items || []).length +
                            (ranking.unrankedItems || []).length !==
                            1
                            ? "s"
                            : ""}
                        </span>
                      </div>
                    </label>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        <div className="add-to-ranking-modal__actions">
          <button
            type="button"
            className="add-to-ranking-modal__cancel"
            onClick={onClose}
            disabled={isAdding}
          >
            Cancel
          </button>
          <button
            type="button"
            className="add-to-ranking-modal__add"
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

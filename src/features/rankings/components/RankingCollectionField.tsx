import { useEffect, useMemo, useRef, useState } from "react";
import type { List } from "../../../state/list";

type RankingCollectionFieldProps = {
  /** Collections available to seed the ranking from */
  collections: List[];
  /** Currently selected collection id ("" when none) */
  selectedCollectionId: string;
  /** Invoked when the selection changes */
  onSelect: (collectionId: string) => void;
  /** Current ranking name (from NameFormModal) */
  name: string;
  /** Sets the ranking name (auto-fills from a chosen collection) */
  setName: (value: string) => void;
  /** Whether the form is currently submitting */
  isSubmitting: boolean;
};

/**
 * RankingCollectionField component
 * The optional "Create from Collection" dropdown for the create-ranking flow.
 * Encapsulates dropdown state, viewport positioning, outside-click handling,
 * and auto-filling the ranking name from the selected collection.
 */
export function RankingCollectionField({
  collections,
  selectedCollectionId,
  onSelect,
  name,
  setName,
  isSubmitting,
}: RankingCollectionFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const lastPopulatedCollectionIdRef = useRef<string | null>(null);

  const selectedCollection = useMemo(() => {
    if (!selectedCollectionId) {
      return null;
    }
    return collections.find((c) => c.id === selectedCollectionId) ?? null;
  }, [selectedCollectionId, collections]);

  const filteredCollections = useMemo(() => {
    if (!searchQuery.trim()) {
      return collections;
    }
    const query = searchQuery.toLowerCase().trim();
    return collections.filter((collection) =>
      collection.name.toLowerCase().includes(query)
    );
  }, [collections, searchQuery]);

  /**
   * Auto-fills the ranking name from the selected collection when empty.
   */
  useEffect(() => {
    if (
      selectedCollectionId &&
      selectedCollectionId !== lastPopulatedCollectionIdRef.current
    ) {
      const collection = collections.find((c) => c.id === selectedCollectionId);
      if (collection && !name.trim()) {
        lastPopulatedCollectionIdRef.current = selectedCollectionId;
        setName(collection.name);
      }
    } else if (!selectedCollectionId) {
      lastPopulatedCollectionIdRef.current = null;
    }
    // Only react to selection changes, not to every name keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCollectionId, collections]);

  /**
   * Positions the fixed dropdown under its trigger button.
   */
  useEffect(() => {
    if (isOpen && buttonRef.current && dropdownRef.current) {
      const buttonRect = buttonRef.current.getBoundingClientRect();
      const dropdown = dropdownRef.current;
      dropdown.style.top = `${buttonRect.bottom + 4}px`;
      dropdown.style.left = `${buttonRect.left}px`;
      dropdown.style.width = `${buttonRect.width}px`;
    }
  }, [isOpen]);

  /**
   * Closes the dropdown when clicking outside of it.
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  if (collections.length === 0) {
    return null;
  }

  return (
    <div className="create-ranking-modal__field">
      <label className="create-ranking-modal__label">
        Create from Collection (Optional)
      </label>
      <div className="create-ranking-modal__dropdown-container" ref={containerRef}>
        <button
          ref={buttonRef}
          type="button"
          className="create-ranking-modal__dropdown-button"
          onClick={() => setIsOpen(!isOpen)}
          disabled={isSubmitting}
          aria-expanded={isOpen}
          aria-label="Select collection"
          aria-haspopup="listbox"
        >
          <span className="create-ranking-modal__dropdown-button-text">
            {selectedCollection
              ? `${selectedCollection.name} (${selectedCollection.items.length} items)`
              : "None - Create empty ranking"}
          </span>
          <div className="create-ranking-modal__dropdown-button-actions">
            {selectedCollectionId && (
              <button
                type="button"
                className="create-ranking-modal__clear create-ranking-modal__clear--inline"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect("");
                }}
                aria-label="Clear collection"
                title="Clear collection"
              >
                <i className="fas fa-times" />
              </button>
            )}
            <i className="fas fa-chevron-down" />
          </div>
        </button>
        {isOpen && (
          <div
            ref={dropdownRef}
            className="create-ranking-modal__dropdown create-ranking-modal__dropdown--searchable"
          >
            <div className="create-ranking-modal__dropdown-search">
              <input
                type="text"
                className="create-ranking-modal__dropdown-search-input input-primary"
                placeholder="Search collections..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                autoFocus
                aria-label="Search collections"
              />
            </div>
            <button
              type="button"
              className={`create-ranking-modal__dropdown-option ${
                !selectedCollectionId
                  ? "create-ranking-modal__dropdown-option--selected"
                  : ""
              }`}
              onClick={() => {
                onSelect("");
                setIsOpen(false);
                setSearchQuery("");
              }}
            >
              None - Create empty ranking
            </button>
            {filteredCollections.length > 0 ? (
              filteredCollections.map((collection) => (
                <button
                  key={collection.id}
                  type="button"
                  className={`create-ranking-modal__dropdown-option ${
                    selectedCollectionId === collection.id
                      ? "create-ranking-modal__dropdown-option--selected"
                      : ""
                  }`}
                  onClick={() => {
                    onSelect(collection.id);
                    setIsOpen(false);
                    setSearchQuery("");
                  }}
                >
                  {collection.name} ({collection.items.length} items)
                </button>
              ))
            ) : (
              <div className="create-ranking-modal__dropdown-empty">
                No collections found
              </div>
            )}
          </div>
        )}
      </div>
      {selectedCollectionId && (
        <div className="create-ranking-modal__hint">
          All items from the selected collection will be added to the ranking as
          unranked items. The ranking will stay in sync with the collection.
        </div>
      )}
    </div>
  );
}

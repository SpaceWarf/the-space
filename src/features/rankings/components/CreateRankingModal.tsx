import { useEffect, useMemo, useRef, useState } from "react";
import { BaseModal } from "../../../components/modal";
import { Spinner } from "../../../components/spinner/spinner";
import type { List } from "../../../state/list";
import "../styles/create-ranking-modal.scss";

type CreateRankingModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string, listId?: string) => Promise<void>;
  initialName?: string;
  isEditing?: boolean;
  collections?: List[];
};

/**
 * CreateRankingModal component
 * Modal for creating or editing a ranking name
 */
export function CreateRankingModal({
  isOpen,
  onClose,
  onCreate,
  initialName = "",
  isEditing = false,
  collections = [],
}: CreateRankingModalProps) {
  const [name, setName] = useState(initialName);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>("");
  const [isCollectionDropdownOpen, setIsCollectionDropdownOpen] = useState(false);
  const [collectionSearchQuery, setCollectionSearchQuery] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const collectionDropdownRef = useRef<HTMLDivElement>(null);
  const dropdownButtonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const lastPopulatedCollectionIdRef = useRef<string | null>(null);

  /**
   * Handles form submission
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Ranking name cannot be empty");
      return;
    }

    try {
      setIsCreating(true);
      await onCreate(
        name.trim(),
        selectedCollectionId || undefined
      );
      setName("");
      setSelectedCollectionId("");
      lastPopulatedCollectionIdRef.current = null;
      onClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to save ranking";
      setError(errorMessage);
    } finally {
      setIsCreating(false);
    }
  };

  /**
   * Gets the selected collection
   */
  const selectedCollection = useMemo(() => {
    if (!selectedCollectionId) {
      return null;
    }
    return collections.find((c) => c.id === selectedCollectionId) ?? null;
  }, [selectedCollectionId, collections]);

  /**
   * Auto-populate name field when collection is selected (only if name is empty)
   * This only runs when a collection is selected, not when the collection name changes
   */
  useEffect(() => {
    if (selectedCollectionId && selectedCollectionId !== lastPopulatedCollectionIdRef.current) {
      const collection = collections.find((c) => c.id === selectedCollectionId);
      if (collection) {
        // Only populate if name field is currently empty
        setName((currentName) => {
          if (!currentName.trim()) {
            lastPopulatedCollectionIdRef.current = selectedCollectionId;
            return collection.name;
          }
          return currentName;
        });
      }
    } else if (!selectedCollectionId) {
      // Reset ref when collection is cleared
      lastPopulatedCollectionIdRef.current = null;
    }
  }, [selectedCollectionId, collections]); // Only trigger on selection change, not on name changes

  /**
   * Filters collections based on search query
   */
  const filteredCollections = useMemo(() => {
    if (!collectionSearchQuery.trim()) {
      return collections;
    }
    const query = collectionSearchQuery.toLowerCase().trim();
    return collections.filter((collection) =>
      collection.name.toLowerCase().includes(query)
    );
  }, [collections, collectionSearchQuery]);

  /**
   * Calculates and sets dropdown position when it opens
   */
  useEffect(() => {
    if (isCollectionDropdownOpen && dropdownButtonRef.current && dropdownRef.current) {
      const buttonRect = dropdownButtonRef.current.getBoundingClientRect();
      const dropdown = dropdownRef.current;
      
      // Set position relative to viewport
      dropdown.style.top = `${buttonRect.bottom + 4}px`; // 4px = $spacing-xs
      dropdown.style.left = `${buttonRect.left}px`;
      dropdown.style.width = `${buttonRect.width}px`;
    }
  }, [isCollectionDropdownOpen]);

  /**
   * Closes dropdown when clicking outside
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        collectionDropdownRef.current &&
        !collectionDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCollectionDropdownOpen(false);
        setCollectionSearchQuery("");
      }
    };

    if (isCollectionDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isCollectionDropdownOpen]);

  /**
   * Resets form when modal opens/closes or initialName changes
   */
  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setSelectedCollectionId("");
      setCollectionSearchQuery("");
      setIsCollectionDropdownOpen(false);
      setError(null);
      lastPopulatedCollectionIdRef.current = null;
    }
  }, [isOpen, initialName]);

  /**
   * Handles modal close
   */
  const handleClose = () => {
    if (!isCreating) {
      setName(initialName);
      setSelectedCollectionId("");
      setCollectionSearchQuery("");
      setIsCollectionDropdownOpen(false);
      setError(null);
      lastPopulatedCollectionIdRef.current = null;
      onClose();
    }
  };

  const footer = (
    <>
      <button
        type="button"
        className="create-ranking-modal__button create-ranking-modal__button--secondary"
        onClick={handleClose}
        disabled={isCreating}
        aria-label="Cancel"
      >
        Cancel
      </button>
      <button
        type="submit"
        form="create-ranking-form"
        className="create-ranking-modal__button create-ranking-modal__button--primary"
        disabled={isCreating || !name.trim()}
        aria-label={isEditing ? "Save ranking" : "Create ranking"}
      >
        {isCreating ? (
          <>
            <Spinner size="small" variant="dots" />
            <span>{isEditing ? "Saving..." : "Creating..."}</span>
          </>
        ) : isEditing ? (
          "Save"
        ) : (
          "Create"
        )}
      </button>
    </>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditing ? "Edit Ranking" : "Create New Ranking"}
      footer={footer}
      className="create-ranking-modal"
    >
      <form
        id="create-ranking-form"
        onSubmit={handleSubmit}
        className="create-ranking-modal__form"
      >
          <div className="create-ranking-modal__field">
            <label htmlFor="ranking-name" className="create-ranking-modal__label">
              Ranking Name
            </label>
            <input
              id="ranking-name"
              type="text"
              className="create-ranking-modal__input input-primary"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter ranking name..."
              disabled={isCreating}
              autoFocus
              aria-required="true"
              aria-invalid={error !== null}
              aria-describedby={error ? "ranking-name-error" : undefined}
            />
            {error && (
              <div id="ranking-name-error" className="create-ranking-modal__error" role="alert">
                {error}
              </div>
            )}
          </div>

          {!isEditing && collections.length > 0 && (
            <div className="create-ranking-modal__field">
              <label className="create-ranking-modal__label">
                Create from Collection (Optional)
              </label>
              <div
                className="create-ranking-modal__dropdown-container"
                ref={collectionDropdownRef}
              >
                <button
                  ref={dropdownButtonRef}
                  type="button"
                  className="create-ranking-modal__dropdown-button"
                  onClick={() =>
                    setIsCollectionDropdownOpen(!isCollectionDropdownOpen)
                  }
                  disabled={isCreating}
                  aria-expanded={isCollectionDropdownOpen}
                  aria-label="Select collection"
                  aria-haspopup="listbox"
                >
                  <span className="create-ranking-modal__dropdown-button-text">
                    {selectedCollection
                      ? `${selectedCollection.name} (${selectedCollection.tmdbIds.length} items)`
                      : "None - Create empty ranking"}
                  </span>
                  <div className="create-ranking-modal__dropdown-button-actions">
                    {selectedCollectionId && (
                      <button
                        type="button"
                        className="create-ranking-modal__clear create-ranking-modal__clear--inline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCollectionId("");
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
                {isCollectionDropdownOpen && (
                  <div
                    ref={dropdownRef}
                    className="create-ranking-modal__dropdown create-ranking-modal__dropdown--searchable"
                  >
                    <div className="create-ranking-modal__dropdown-search">
                      <input
                        type="text"
                        className="create-ranking-modal__dropdown-search-input input-primary"
                        placeholder="Search collections..."
                        value={collectionSearchQuery}
                        onChange={(e) => setCollectionSearchQuery(e.target.value)}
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
                        setSelectedCollectionId("");
                        setIsCollectionDropdownOpen(false);
                        setCollectionSearchQuery("");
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
                            setSelectedCollectionId(collection.id);
                            setIsCollectionDropdownOpen(false);
                            setCollectionSearchQuery("");
                          }}
                        >
                          {collection.name} ({collection.tmdbIds.length} items)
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
                  All items from the selected collection will be added to the
                  ranking as unranked items. The ranking will stay in sync with
                  the collection.
                </div>
              )}
            </div>
          )}

      </form>
    </BaseModal>
  );
}


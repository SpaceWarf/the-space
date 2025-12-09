import { useState } from "react";
import { Dropdown } from "./Dropdown";

/**
 * DirectorFilter component props
 */
type DirectorFilterProps = {
  /** Available directors */
  availableDirectors: string[];
  /** Selected director */
  selectedDirector: string | null;
  /** Director change handler */
  onDirectorChange: (director: string | null) => void;
};

/**
 * DirectorFilter component
 * Provides director/creator filtering with search
 */
export function DirectorFilter({
  availableDirectors,
  selectedDirector,
  onDirectorChange,
}: DirectorFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const handleClear = () => {
    onDirectorChange(null);
  };

  const filteredDirectors = availableDirectors.filter((director) =>
    director.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  return (
    <Dropdown
      label="Director / Creator"
      displayText={selectedDirector || "All Directors / Creators"}
      isOpen={isOpen}
      onToggle={() => {
        setIsOpen(!isOpen);
        if (!isOpen) {
          setSearchQuery("");
        }
      }}
      showClear={selectedDirector !== null}
      onClear={handleClear}
      disabled={availableDirectors.length === 0}
      searchable={true}
    >
      {isOpen && (
        <>
          {availableDirectors.length > 0 ? (
            <>
              <div className="filters__dropdown-search">
                <input
                  type="text"
                  className="filters__dropdown-search-input input-primary"
                  placeholder="Search directors..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              </div>
              <button
                type="button"
                className={`filters__dropdown-option ${
                  selectedDirector === null
                    ? "filters__dropdown-option--selected"
                    : ""
                }`}
                onClick={() => {
                  onDirectorChange(null);
                  setIsOpen(false);
                  setSearchQuery("");
                }}
              >
                All Directors / Creators
              </button>
              {filteredDirectors.length > 0 ? (
                filteredDirectors.map((director) => (
                  <button
                    key={director}
                    type="button"
                    className={`filters__dropdown-option ${
                      selectedDirector === director
                        ? "filters__dropdown-option--selected"
                        : ""
                    }`}
                    onClick={() => {
                      onDirectorChange(director);
                      setIsOpen(false);
                      setSearchQuery("");
                    }}
                  >
                    {director}
                  </button>
                ))
              ) : (
                <div className="filters__dropdown-empty">No directors found</div>
              )}
            </>
          ) : (
            <div className="filters__dropdown-empty">
              No directors available in your library
            </div>
          )}
        </>
      )}
    </Dropdown>
  );
}


import { useState } from "react";
import { Dropdown } from "./Dropdown";

/**
 * GenreFilter component props
 */
type GenreFilterProps = {
  /** Available genres */
  availableGenres: Array<{ id: number; name: string }>;
  /** Selected genre IDs */
  selectedGenres: number[];
  /** Genres change handler */
  onGenresChange: (genres: number[]) => void;
};

/**
 * GenreFilter component
 * Provides genre-based filtering with search
 */
export function GenreFilter({
  availableGenres,
  selectedGenres,
  onGenresChange,
}: GenreFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const handleToggle = (genreId: number) => {
    if (selectedGenres.includes(genreId)) {
      onGenresChange(selectedGenres.filter((id) => id !== genreId));
    } else {
      onGenresChange([...selectedGenres, genreId]);
    }
  };

  const handleClear = () => {
    onGenresChange([]);
  };

  const filteredGenres = availableGenres.filter((genre) =>
    genre.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  const getDisplayText = () => {
    if (selectedGenres.length === 0) {
      return "All Genres";
    }
    if (selectedGenres.length === 1) {
      return (
        availableGenres.find((g) => g.id === selectedGenres[0])?.name ||
        "1 selected"
      );
    }
    return `${selectedGenres.length} selected`;
  };

  return (
    <Dropdown
      label="Genre"
      displayText={getDisplayText()}
      isOpen={isOpen}
      onToggle={() => {
        setIsOpen(!isOpen);
        if (!isOpen) {
          setSearchQuery("");
        }
      }}
      showClear={selectedGenres.length > 0}
      onClear={handleClear}
      disabled={availableGenres.length === 0}
      searchable={true}
    >
      {isOpen && (
        <>
          {availableGenres.length > 0 ? (
            <>
              <div className="filters__dropdown-search">
                <input
                  type="text"
                  className="filters__dropdown-search-input input-primary"
                  placeholder="Search genres..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              </div>
              {filteredGenres.length > 0 ? (
                filteredGenres.map((genre) => (
                  <label
                    key={genre.id}
                    className="filters__dropdown-option filters__dropdown-option--checkbox"
                  >
                    <input
                      type="checkbox"
                      checked={selectedGenres.includes(genre.id)}
                      onChange={() => handleToggle(genre.id)}
                    />
                    <span>{genre.name}</span>
                  </label>
                ))
              ) : (
                <div className="filters__dropdown-empty">No genres found</div>
              )}
            </>
          ) : (
            <div className="filters__dropdown-empty">
              No genres available in your library
            </div>
          )}
        </>
      )}
    </Dropdown>
  );
}


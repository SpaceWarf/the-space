/**
 * SearchInput component props
 */
type SearchInputProps = {
  /** Current search query */
  value: string;
  /** Search query change handler */
  onChange: (query: string) => void;
  /** Placeholder text */
  placeholder?: string;
  /** Input ID */
  id?: string;
  /** Label text */
  label?: string;
};

/**
 * SearchInput component
 * Provides a search input with clear button
 */
export function SearchInput({
  value,
  onChange,
  placeholder = "Search by name...",
  id = "search",
  label = "Search",
}: SearchInputProps) {
  return (
    <div className="filters__group">
      <label htmlFor={id} className="filters__label">
        {label}
      </label>
      <div className="filters__input-wrapper">
        <input
          id={id}
          type="text"
          className="filters__input input-primary"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {value.trim() !== "" && (
          <button
            type="button"
            className="filters__clear"
            onClick={() => onChange("")}
            aria-label="Clear search"
            title="Clear search"
          >
            <i className="fas fa-times" />
          </button>
        )}
      </div>
    </div>
  );
}


import { useEffect, useState } from "react";
import { Dropdown } from "../../../components/filters/Dropdown";
import type { DiscoverTag } from "../../../state/discover";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/tag-search-filter.scss";

/**
 * Debounce delay (ms) before issuing a search request as the user types.
 */
const SEARCH_DEBOUNCE_MS = 350;

/**
 * Props for the TagSearchFilter component.
 */
interface TagSearchFilterProps {
  /** Field label (e.g. "Keyword", "Actor") */
  label: string;
  /** Placeholder for the search input */
  placeholder: string;
  /** Currently selected tags */
  selected: DiscoverTag[];
  /** Called with the next selection when tags are added/removed */
  onChange: (selected: DiscoverTag[]) => void;
  /** Async search function resolving names to selectable tags */
  search: (query: string) => Promise<DiscoverTag[]>;
}

/**
 * An async, multi-select filter that resolves a free-text query (keyword or
 * actor name) into TMDB tags via the supplied search function. Selected tags
 * are shown as removable chips and surfaced to the parent as id + name.
 */
export function TagSearchFilter({
  label,
  placeholder,
  selected,
  onChange,
  search,
}: TagSearchFilterProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [query, setQuery] = useState<string>("");
  const [results, setResults] = useState<DiscoverTag[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || !trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timeoutId = setTimeout(async () => {
      try {
        const found = await search(trimmed);
        if (!cancelled) {
          setResults(found);
        }
      } catch (error) {
        ErrorHandler.handle(error, "Tag Search");
        if (!cancelled) {
          setResults([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [query, isOpen, search]);

  /**
   * Adds a tag to the selection (ignoring duplicates).
   * @param tag - The tag to add
   */
  const handleAdd = (tag: DiscoverTag): void => {
    if (selected.some((item) => item.id === tag.id)) {
      return;
    }
    onChange([...selected, tag]);
  };

  /**
   * Removes a tag from the selection.
   * @param tagId - The id of the tag to remove
   */
  const handleRemove = (tagId: number): void => {
    onChange(selected.filter((item) => item.id !== tagId));
  };

  const displayText =
    selected.length === 0
      ? `Any ${label.toLowerCase()}`
      : selected.length === 1
      ? selected[0].name
      : `${selected.length} selected`;

  const selectableResults = results.filter(
    (result) => !selected.some((item) => item.id === result.id)
  );

  /**
   * Renders the dropdown body (search input, chips, and results).
   * @returns The dropdown contents
   */
  const renderBody = (): React.ReactNode => {
    if (loading) {
      return <div className="filters__dropdown-empty">Searching...</div>;
    }
    if (query.trim() && selectableResults.length === 0) {
      return <div className="filters__dropdown-empty">No matches found</div>;
    }
    if (!query.trim()) {
      return (
        <div className="filters__dropdown-empty">
          Type to search {label.toLowerCase()}s
        </div>
      );
    }
    return (
      <>
        {selectableResults.map((result) => (
          <button
            key={result.id}
            type="button"
            className="filters__dropdown-option"
            onClick={() => handleAdd(result)}
          >
            <span>{result.name}</span>
          </button>
        ))}
      </>
    );
  };

  return (
    <Dropdown
      label={label}
      displayText={displayText}
      isOpen={isOpen}
      onToggle={() => {
        setIsOpen(!isOpen);
        if (!isOpen) {
          setQuery("");
        }
      }}
      showClear={selected.length > 0}
      onClear={() => onChange([])}
      searchable={true}
    >
      <div className="filters__dropdown-search">
        <input
          type="text"
          className="filters__dropdown-search-input input-primary"
          placeholder={placeholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onClick={(event) => event.stopPropagation()}
          autoFocus
        />
      </div>
      {selected.length > 0 && (
        <div className="tag-search-filter__chips">
          {selected.map((tag) => (
            <button
              key={tag.id}
              type="button"
              className="tag-search-filter__chip"
              onClick={() => handleRemove(tag.id)}
              aria-label={`Remove ${tag.name}`}
            >
              <span>{tag.name}</span>
              <i className="fas fa-times" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      {renderBody()}
    </Dropdown>
  );
}

import "../styles/library-header.scss";

/**
 * Library header props
 */
type LibraryHeaderProps = {
  /** Handler for opening add item modal */
  onAddItem: () => void;
};

/**
 * Library header component
 * Displays title and add item button
 */
export function LibraryHeader({ onAddItem }: LibraryHeaderProps) {
  return (
    <div className="library-header">
      <h1 className="library-header__title">My Library</h1>
      <button
        type="button"
        className="library-header__add-button btn-primary"
        onClick={onAddItem}
      >
        <i className="fas fa-plus" /> Add Item
      </button>
    </div>
  );
}


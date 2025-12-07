import { Button } from "../../../components/button";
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
      <Button
        variant="primary"
        onClick={onAddItem}
        className="library-header__add-button"
        icon={<i className="fas fa-plus" />}
      >
        Add Item
      </Button>
    </div>
  );
}


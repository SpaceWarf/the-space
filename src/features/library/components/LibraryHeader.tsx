import { Button } from "../../../components/button";
import { ExportMenu, printAction } from "../../../components/export-csv";
import "../styles/library-header.scss";

/**
 * Library header props
 */
type LibraryHeaderProps = {
  /** Handler for opening add item modal */
  onAddItem: () => void;
  /** Handler for opening the CSV export modal (024) */
  onExport?: () => void;
};

/**
 * Library header component
 * Displays title and add item button
 */
export function LibraryHeader({ onAddItem, onExport }: LibraryHeaderProps) {
  return (
    <div className="library-header">
      <h1 className="library-header__title">My Library</h1>
      <div className="library-header__actions">
        {onExport && (
          <ExportMenu
            triggerClassName="button button--secondary"
            ariaLabel="Export options"
            items={[
              {
                id: "csv",
                icon: "fas fa-download",
                label: "Export CSV",
                onClick: onExport,
              },
              printAction(),
            ]}
          />
        )}
        <Button
          variant="primary"
          onClick={onAddItem}
          className="library-header__add-button"
          icon={<i className="fas fa-plus" />}
        >
          Add Item
        </Button>
      </div>
    </div>
  );
}
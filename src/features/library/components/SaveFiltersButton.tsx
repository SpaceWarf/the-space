import { useState } from "react";
import { Button } from "../../../components/button";
import { NameFormModal } from "../../../components/name-form-modal";
import "../styles/saved-filters-bar.scss";

type SaveFiltersButtonProps = {
  /** Saves the current filter state under a name; may throw */
  onSave: (name: string) => Promise<void>;
};

/**
 * SaveFiltersButton component
 * Opens a naming modal and saves the current Library filter, sort, and
 * grouping state as a named preset. Always enabled: saving the default
 * state (or just a changed sort/grouping) is a valid preset. Lives in
 * the view-controls row so showing/hiding filters never shifts the page
 * layout.
 */
export function SaveFiltersButton({ onSave }: SaveFiltersButtonProps) {
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => setIsSaveModalOpen(true)}
        icon={<i className="fas fa-bookmark" />}
        className="save-filters-button"
      >
        Save filters
      </Button>

      <NameFormModal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        title="Save Current Filters"
        label="Filter Name"
        placeholder="Enter filter name..."
        fieldId="saved-filter-name"
        formId="save-saved-filter-form"
        className="saved-filter-modal"
        emptyError="Filter name cannot be empty"
        saveError="Failed to save filter"
        onSubmit={onSave}
      />
    </>
  );
}

import { useState } from "react";
import { NameFormModal } from "../../../components/name-form-modal";
import type { List } from "../../../state/list";
import { RankingCollectionField } from "./RankingCollectionField";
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
 * Ranking-specific wrapper around the shared NameFormModal, adding an optional
 * "Create from Collection" field when creating a new ranking.
 */
export function CreateRankingModal({
  isOpen,
  onClose,
  onCreate,
  initialName = "",
  isEditing = false,
  collections = [],
}: CreateRankingModalProps) {
  const [selectedCollectionId, setSelectedCollectionId] = useState("");

  return (
    <NameFormModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Ranking" : "Create New Ranking"}
      label="Ranking Name"
      placeholder="Enter ranking name..."
      fieldId="ranking-name"
      formId="create-ranking-form"
      className="create-ranking-modal"
      isEditing={isEditing}
      initialName={initialName}
      emptyError="Ranking name cannot be empty"
      saveError="Failed to save ranking"
      onOpenReset={() => setSelectedCollectionId("")}
      onSubmit={(name) => onCreate(name, selectedCollectionId || undefined)}
      renderExtra={({ name, setName, isSubmitting }) =>
        !isEditing && collections.length > 0 ? (
          <RankingCollectionField
            collections={collections}
            selectedCollectionId={selectedCollectionId}
            onSelect={setSelectedCollectionId}
            name={name}
            setName={setName}
            isSubmitting={isSubmitting}
          />
        ) : null
      }
    />
  );
}

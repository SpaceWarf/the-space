import type { Item, ItemStatus } from "../../../state/item";
import "../styles/item-actions.scss";

/**
 * Item actions props
 */
type ItemActionsProps = {
  /** The item */
  item: Item;
  /** Handler for status change */
  onStatusChange: (itemId: string, newStatus: ItemStatus) => void;
};

/**
 * Item actions component
 * Displays buttons to change item status based on media type and current status
 */
export function ItemActions({ item, onStatusChange }: ItemActionsProps) {
  /**
   * Gets available status transitions for the item
   */
  const getAvailableStatuses = (): ItemStatus[] => {
    if (item.mediaType === "movie") {
      // Movies: to_watch -> watched, watched -> to_watch
      if (item.status === "to_watch") {
        return ["watched"];
      } else if (item.status === "watched") {
        return ["to_watch"];
      }
      return [];
    } else {
      // TV Series: to_watch -> watching -> watched, watching -> to_watch, watched -> to_watch
      if (item.status === "to_watch") {
        return ["watching"];
      } else if (item.status === "watching") {
        return ["watched", "to_watch"];
      } else if (item.status === "watched") {
        return ["to_watch"];
      }
      return [];
    }
  };

  /**
   * Gets label and icon for status button based on current status and target status
   */
  const getStatusConfig = (
    targetStatus: ItemStatus,
    currentStatus: ItemStatus
  ): { label: string; icon: string } => {
    switch (targetStatus) {
      case "to_watch":
        // If coming from "watching" (TV shows), it's "Stop Watching"
        if (currentStatus === "watching") {
          return { label: "Stop Watching", icon: "fa-pause" };
        }
        // If coming from "watched", it's "Mark as To Watch" with refresh icon
        return { label: "Mark as To Watch", icon: "fa-redo" };
      case "watching":
        return { label: "Start Watching", icon: "fa-play" };
      case "watched":
        return { label: "Mark as Watched", icon: "fa-check" };
    }
  };

  const availableStatuses = getAvailableStatuses();

  if (availableStatuses.length === 0) {
    return null;
  }

  return (
    <div className="item-actions" onClick={(e) => e.stopPropagation()}>
      {availableStatuses.map((status) => {
        const { label, icon } = getStatusConfig(status, item.status);
        return (
          <button
            key={status}
            type="button"
            className="item-actions__button btn-secondary"
            onClick={() => onStatusChange(item.id, status)}
          >
            <i className={`fas ${icon}`} />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

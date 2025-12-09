import { ITEM_STATUS } from "../../../constants";
import type { Item, ItemStatus } from "../../../state/item";

/**
 * ItemActions component props
 */
type ItemActionsProps = {
  /** The item */
  item: Item;
  /** Whether item is in downloader */
  isInDownloader: boolean;
  /** Whether item can be played */
  canPlay: boolean;
  /** Whether download is in progress */
  isDownloading: boolean;
  /** Download button click handler */
  onDownload: () => void;
  /** Play button click handler */
  onPlay: () => void;
  /** Status change handler */
  onStatusChange: (itemId: string, newStatus: ItemStatus) => void;
  /** Delete button click handler */
  onDelete: () => void;
};

/**
 * ItemActions component
 * Displays action buttons for the item
 */
export function ItemActions({
  item,
  isInDownloader,
  canPlay,
  isDownloading,
  onDownload,
  onPlay,
  onStatusChange,
  onDelete,
}: ItemActionsProps) {
  /**
   * Gets available status transitions for the item
   */
  const getAvailableStatuses = (): ItemStatus[] => {
    if (item.mediaType === "movie") {
      if (item.status === ITEM_STATUS.TO_WATCH) {
        return [ITEM_STATUS.WATCHED];
      } else if (item.status === ITEM_STATUS.WATCHED) {
        return [ITEM_STATUS.TO_WATCH];
      }
      return [];
    } else {
      if (item.status === ITEM_STATUS.TO_WATCH) {
        return [ITEM_STATUS.WATCHING];
      } else if (item.status === ITEM_STATUS.WATCHING) {
        return [ITEM_STATUS.WATCHED, ITEM_STATUS.TO_WATCH];
      } else if (item.status === ITEM_STATUS.WATCHED) {
        return [ITEM_STATUS.TO_WATCH];
      }
      return [];
    }
  };

  /**
   * Gets status button configuration
   */
  const getStatusConfig = (
    targetStatus: ItemStatus,
    currentStatus: ItemStatus
  ): { label: string; icon: string } => {
    switch (targetStatus) {
      case ITEM_STATUS.TO_WATCH:
        if (currentStatus === ITEM_STATUS.WATCHING) {
          return { label: "Stop Watching", icon: "fa-pause" };
        }
        return { label: "Mark as To Watch", icon: "fa-redo" };
      case ITEM_STATUS.WATCHING:
        return { label: "Start Watching", icon: "fa-play" };
      case ITEM_STATUS.WATCHED:
        return { label: "Mark as Watched", icon: "fa-check" };
      default:
        return { label: "", icon: "" };
    }
  };

  const availableStatuses = getAvailableStatuses();

  return (
    <div className="item-detail__actions">
      {!isInDownloader && (
        <button
          type="button"
          className="item-detail__action-btn item-detail__action-btn--download"
          onClick={onDownload}
          disabled={isDownloading}
          aria-label={isDownloading ? "Adding to downloader..." : "Download item"}
        >
          <i
            className={`fas ${
              isDownloading ? "fa-spinner fa-spin" : "fa-download"
            }`}
          />
          <span>{isDownloading ? "Adding..." : "Download"}</span>
        </button>
      )}
      {canPlay && (
        <button
          type="button"
          className="item-detail__action-btn item-detail__action-btn--play"
          onClick={onPlay}
          aria-label="Play item"
        >
          <i className="fas fa-play" />
          <span>Play</span>
        </button>
      )}
      {availableStatuses.map((status) => {
        const { label, icon } = getStatusConfig(status, item.status);
        return (
          <button
            key={status}
            type="button"
            className="item-detail__action-btn item-detail__action-btn--icon"
            onClick={() => onStatusChange(item.id, status)}
            data-tooltip={label}
            aria-label={label}
          >
            <i className={`fas ${icon}`} />
          </button>
        );
      })}
      <button
        type="button"
        className="item-detail__action-btn item-detail__action-btn--icon item-detail__action-btn--delete"
        onClick={onDelete}
        data-tooltip="Delete"
        aria-label="Delete"
      >
        <i className="fas fa-trash" />
      </button>
    </div>
  );
}


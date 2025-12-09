import React, { useMemo } from "react";
import { ITEM_STATUS } from "../../constants";
import type { Item, ItemStatus } from "../../state/item";
import "./item-actions.scss";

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
const ItemActionsComponent = function ItemActions({ item, onStatusChange }: ItemActionsProps) {
  /**
   * Gets available status transitions for the item
   */
  const availableStatuses = useMemo((): ItemStatus[] => {
    if (item.mediaType === "movie") {
      // Movies: to_watch -> watched, watched -> to_watch
      if (item.status === ITEM_STATUS.TO_WATCH) {
        return [ITEM_STATUS.WATCHED];
      } else if (item.status === ITEM_STATUS.WATCHED) {
        return [ITEM_STATUS.TO_WATCH];
      }
      return [];
    } else {
      // TV Series: to_watch -> watching -> watched, watching -> to_watch, watched -> to_watch
      if (item.status === ITEM_STATUS.TO_WATCH) {
        return [ITEM_STATUS.WATCHING];
      } else if (item.status === ITEM_STATUS.WATCHING) {
        return [ITEM_STATUS.WATCHED, ITEM_STATUS.TO_WATCH];
      } else if (item.status === ITEM_STATUS.WATCHED) {
        return [ITEM_STATUS.TO_WATCH];
      }
      return [];
    }
  }, [item.mediaType, item.status]);

  /**
   * Gets label and icon for status button based on current status and target status
   */
  const getStatusConfig = (
    targetStatus: ItemStatus,
    currentStatus: ItemStatus
  ): { label: string; icon: string } => {
    switch (targetStatus) {
      case ITEM_STATUS.TO_WATCH:
        // If coming from "watching" (TV shows), it's "Stop Watching"
        if (currentStatus === ITEM_STATUS.WATCHING) {
          return { label: "Stop Watching", icon: "fa-pause" };
        }
        // If coming from "watched", it's "Mark as To Watch" with refresh icon
        return { label: "Mark as To Watch", icon: "fa-redo" };
      case ITEM_STATUS.WATCHING:
        return { label: "Start Watching", icon: "fa-play" };
      case ITEM_STATUS.WATCHED:
        return { label: "Mark as Watched", icon: "fa-check" };
    }
  };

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
            aria-label={label}
          >
            <i className={`fas ${icon}`} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
};

/**
 * Memoized ItemActions component to prevent unnecessary re-renders
 */
export const ItemActions = React.memo(ItemActionsComponent);


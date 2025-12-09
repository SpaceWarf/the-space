import { useMemo } from "react";
import { ITEM_STATUS } from "../../../constants";
import type { Item, ItemStatus } from "../../../state/item";

/**
 * Hook for grouping items by status
 */
export function useLibraryGroups(items: Item[]) {
  /**
   * Groups items by status
   */
  const itemsByStatus = useMemo(() => {
    const grouped: Record<ItemStatus, Item[]> = {
      [ITEM_STATUS.TO_WATCH]: [],
      [ITEM_STATUS.WATCHING]: [],
      [ITEM_STATUS.WATCHED]: [],
    };

    items.forEach((item) => {
      grouped[item.status].push(item);
    });

    return grouped;
  }, [items]);

  return itemsByStatus;
}


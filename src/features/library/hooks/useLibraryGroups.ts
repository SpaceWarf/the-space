import { useMemo } from "react";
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
      to_watch: [],
      watching: [],
      watched: [],
    };

    items.forEach((item) => {
      grouped[item.status].push(item);
    });

    return grouped;
  }, [items]);

  return itemsByStatus;
}


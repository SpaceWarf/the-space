import { useEffect, useRef } from "react";

/**
 * Attaches an IntersectionObserver to a sentinel element and invokes the
 * callback whenever the sentinel scrolls into view, enabling infinite scroll.
 *
 * @param onLoadMore - Called when the sentinel becomes visible
 * @param enabled - Whether observation is active (e.g. more pages remain)
 * @param rootMargin - Margin around the viewport used to pre-trigger loading
 * @returns A ref to attach to the sentinel element
 */
export function useInfiniteScroll(
  onLoadMore: () => void,
  enabled: boolean,
  rootMargin: string = "400px"
): React.RefObject<HTMLDivElement | null> {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Keep the latest callback without re-subscribing the observer each render.
  const onLoadMoreRef = useRef<() => void>(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !enabled) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMoreRef.current();
        }
      },
      { rootMargin }
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [enabled, rootMargin]);

  return sentinelRef;
}

import { useEffect, useState } from "react";

/**
 * Observes a sentinel element and invokes the callback whenever it is visible
 * and loading is enabled, enabling infinite scroll.
 *
 * Visibility is tracked as state (rather than firing only on the
 * enter-viewport event), and the trigger effect re-runs when `onLoadMore`
 * changes identity (e.g. after a page loads). Together this keeps loading the
 * next page while the sentinel remains in view — even when the user scrolls
 * past it quickly or it stays visible after a load completes.
 *
 * @param onLoadMore - Called to load the next page
 * @param enabled - Whether more pages remain and loading is allowed
 * @param rootMargin - Margin around the viewport used to pre-trigger loading
 * @returns A callback ref to attach to the sentinel element
 */
export function useInfiniteScroll(
  onLoadMore: () => void,
  enabled: boolean,
  rootMargin: string = "600px"
): (node: HTMLDivElement | null) => void {
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  const [isIntersecting, setIsIntersecting] = useState<boolean>(false);

  useEffect(() => {
    if (!sentinel) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        setIsIntersecting(entries.some((entry) => entry.isIntersecting));
      },
      { rootMargin }
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [sentinel, rootMargin]);

  useEffect(() => {
    if (enabled && isIntersecting) {
      onLoadMore();
    }
  }, [enabled, isIntersecting, onLoadMore]);

  return setSentinel;
}

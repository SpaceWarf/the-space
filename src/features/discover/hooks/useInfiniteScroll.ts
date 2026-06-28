import { useEffect, useRef, useState } from "react";

/**
 * Maximum number of pages to auto-load while the sentinel stays continuously in
 * view (i.e. without the user scrolling it out and back). This bounds the
 * "keep loading while visible" behaviour so it can never run away into hundreds
 * of requests when the rendered list does not grow past the viewport — for
 * example when most results are filtered out client-side. The counter resets
 * whenever the sentinel leaves the viewport (a real scroll), so normal infinite
 * scrolling is unaffected.
 */
const MAX_AUTOLOAD_WITHOUT_SCROLL = 8;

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
 * To prevent an infinite request loop when the rendered list never grows enough
 * to push the sentinel out of view (e.g. results filtered client-side), the
 * number of consecutive auto-loads is capped until the sentinel next leaves the
 * viewport.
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

  // Consecutive auto-loads since the sentinel was last out of view. Reset to 0
  // whenever the sentinel leaves the viewport so genuine scrolling re-arms it.
  const autoLoadCountRef = useRef<number>(0);

  useEffect(() => {
    if (!sentinel) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const intersecting = entries.some((entry) => entry.isIntersecting);
        if (!intersecting) {
          autoLoadCountRef.current = 0;
        }
        setIsIntersecting(intersecting);
      },
      { rootMargin }
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [sentinel, rootMargin]);

  useEffect(() => {
    if (
      enabled &&
      isIntersecting &&
      autoLoadCountRef.current < MAX_AUTOLOAD_WITHOUT_SCROLL
    ) {
      autoLoadCountRef.current += 1;
      onLoadMore();
    }
  }, [enabled, isIntersecting, onLoadMore]);

  return setSentinel;
}

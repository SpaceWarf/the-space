import { useEffect, useState } from "react";

type ImageState = "loading" | "loaded" | "error";

const imageStates = new Map<string, ImageState>();
const observers = new Map<string, Set<() => void>>();

function updateState(src: string, state: ImageState): void {
  imageStates.set(src, state);
  const subs = observers.get(src);
  if (subs) {
    subs.forEach(fn => fn());
  }
}

export function useImageState(src: string | null | undefined): ImageState {
  const [state, setState] = useState<ImageState>("loading");

  useEffect(() => {
    if (!src) {
      setState("error");
      return;
    }

    // Check cache first
    const cached = imageStates.get(src);
    if (cached && cached !== "loading") {
      setState(cached);
      return;
    }

    setState("loading");

    const fn = () => {
      const current = imageStates.get(src);
      if (current && current !== "loading") {
        setState(current);
      }
    };

    const unsubscribe = () => {
      const currentSubs = observers.get(src);
      if (currentSubs) {
        currentSubs.delete(fn);
      }
    };

    if (!observers.has(src)) {
      observers.set(src, new Set());
    }
    observers.get(src)!.add(fn);

    // Start loading the image
    const img = new Image();
    img.src = src;
    img.onload = () => updateState(src, "loaded");
    img.onerror = () => updateState(src, "error");

    return () => {
      unsubscribe();
    };
  }, [src]);

  return state;
}

export function preloadImage(src: string): void {
  const cached = imageStates.get(src);
  if (cached && cached !== "loading") return;

  const img = new Image();
  img.src = src;
  img.onload = () => updateState(src, "loaded");
  img.onerror = () => updateState(src, "error");
}

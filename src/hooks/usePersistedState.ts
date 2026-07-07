import { type Dispatch, type SetStateAction, useEffect, useState } from "react";

/**
 * Reads and JSON-parses a persisted value from localStorage.
 * @param key - The localStorage key
 * @param fallback - Value returned when the key is missing or unreadable
 * @returns The parsed value, or the fallback on any failure
 */
export function readPersisted<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      return fallback;
    }
    const parsed: unknown = JSON.parse(raw);
    return parsed as T;
  } catch {
    return fallback;
  }
}

/**
 * JSON-serializes and writes a value to localStorage, ignoring failures
 * (e.g. private mode or quota errors).
 * @param key - The localStorage key
 * @param value - The value to persist
 */
export function writePersisted<T>(key: string, value: T): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore write failures.
  }
}

/**
 * A useState variant whose value is persisted to (and restored from)
 * localStorage under the given key.
 * @param key - The localStorage key to persist under
 * @param defaultValue - The value used when nothing is stored yet
 * @returns A [value, setValue] tuple like useState
 */
export function usePersistedState<T>(
  key: string,
  defaultValue: T
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() =>
    readPersisted<T>(key, defaultValue)
  );

  useEffect(() => {
    writePersisted<T>(key, value);
  }, [key, value]);

  return [value, setValue];
}

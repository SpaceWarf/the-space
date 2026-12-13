import { useCallback } from "react";
import { useSearchParams } from "react-router";

/**
 * Reads and writes a single URL search param as a controlled string value, so
 * the param survives reload, Back/Forward, and shared links (017). Writes
 * replace the history entry (matching the Library page's URL-synced filter
 * writer), so typing a query does not flood the history stack.
 *
 * @param paramName - The search param name (e.g. "search")
 * @returns A [value, setValue] tuple like useState
 */
export function useUrlSearchParam(
  paramName: string
): [string, (value: string) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const value = searchParams.get(paramName) ?? "";

  const setValue = useCallback(
    (next: string): void => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (next) {
            params.set(paramName, next);
          } else {
            params.delete(paramName);
          }
          return params;
        },
        { replace: true }
      );
    },
    [paramName, setSearchParams]
  );

  return [value, setValue];
}
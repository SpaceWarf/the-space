import { useContext, useMemo } from "react";
import { DataContext } from "../../../contexts/DataContext";

/**
 * The set of TMDB ids already present in the user's library. Used to exclude or
 * flag discovered titles the user already owns.
 * @returns A set of library TMDB ids
 */
export function useLibraryTmdbIds(): Set<number> {
  const { items } = useContext(DataContext);
  return useMemo(
    () => new Set(items.map((item) => item.tmdbId)),
    [items]
  );
}

import type { Item } from "../../../state/item";
import type { TmdbDiscoverMovieResult, TmdbGenre } from "../../../state/tmdb";

/**
 * Converts a TMDB discover/recommendation result into an Item-shaped object so
 * it can be rendered by the shared Poster component.
 *
 * Discover results are not persisted library items, so synthetic values are
 * used for the database fields (id is prefixed to avoid clashing with real
 * Firestore ids, and the item is always treated as "to_watch").
 *
 * @param result - The raw TMDB discover result
 * @param genresById - Lookup of genre id to genre object for resolving genre_ids
 * @param userId - The current user's id (used for the synthetic Item.userId)
 * @returns An Item suitable for the Poster component
 */
export function discoverResultToItem(
  result: TmdbDiscoverMovieResult,
  genresById: ReadonlyMap<number, TmdbGenre>,
  userId: string
): Item {
  const genres: TmdbGenre[] = result.genre_ids
    .map((genreId) => genresById.get(genreId))
    .filter((genre): genre is TmdbGenre => genre !== undefined);

  const now = new Date();
  const mediaType = result.mediaType ?? "movie";

  // Note: Item overrides TmdbEnrichedItem's string `status` with ItemStatus, so
  // the TMDB release status is intentionally not represented here.
  const item: Item = {
    id: `discover-${mediaType}-${result.id}`,
    userId,
    status: "to_watch",
    createdAt: now,
    updatedAt: now,
    deleted: false,
    tmdbId: result.id,
    title: result.title,
    mediaType,
    posterPath: result.poster_path,
    backdropPath: result.backdrop_path,
    overview: result.overview,
    releaseDate: result.release_date || null,
    voteAverage: result.vote_average,
    voteCount: result.vote_count,
    popularity: result.popularity,
    genres,
    originalLanguage: result.original_language,
    originalTitle: result.original_title,
    tagline: "",
    homepage: "",
    ...(result.runtime !== undefined && { runtime: result.runtime }),
  };

  return item;
}

import { Poster } from "../../../components/poster";
import type {
  TmdbDiscoverMovieResult,
  TmdbGenre,
} from "../../../state/tmdb";
import { discoverResultToItem } from "../utils/discoverMapper";
import "../styles/discover-results.scss";

/**
 * Props for the DiscoverResults component.
 */
interface DiscoverResultsProps {
  /** The results to display (in order) */
  results: TmdbDiscoverMovieResult[];
  /** Lookup of genre id to genre object for resolving result genres */
  genresById: ReadonlyMap<number, TmdbGenre>;
  /** The current user's id (for the synthetic Item.userId) */
  userId: string;
  /** Handler for adding a result to the user's library */
  onAddToLibrary: (tmdbId: number, mediaType: "movie" | "tv") => Promise<void>;
}

/**
 * Renders the Discover results as a responsive grid of posters.
 */
export function DiscoverResults({
  results,
  genresById,
  userId,
  onAddToLibrary,
}: DiscoverResultsProps) {
  return (
    <div className="discover-results">
      {results.map((result) => (
        <Poster
          key={result.id}
          item={discoverResultToItem(result, genresById, userId)}
          onAddToLibrary={onAddToLibrary}
          enableAdminLock={false}
        />
      ))}
    </div>
  );
}

import { useContext, useEffect, useMemo, useState } from "react";
import { ConfirmModal } from "../../../components/modal";
import { Spinner } from "../../../components/spinner/spinner";
import { DOWNLOAD_STATUS } from "../../../constants";
import { DataContext } from "../../../contexts/DataContext";
import { useToast } from "../../../hooks/useToast";
import { FirestoreService } from "../../../services/firestore";
import { RadarrService } from "../../../services/radarr";
import { SonarrService } from "../../../services/sonarr";
import { TmdbService } from "../../../services/tmdb";
import type { RadarrMovie } from "../../../state/radarr";
import type { SonarrSeries } from "../../../state/sonarr";
import {
  getMovieDownloadStatus,
  getSeriesDownloadStatus,
} from "../../../utils/downloadStatus";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/admin-orphaned-downloads-section.scss";

/**
 * Source downloader that owns an orphaned download.
 */
type OrphanSource = "radarr" | "sonarr";

/**
 * Category of orphan:
 * - "true": the item is not in any user's library at all.
 * - "watched": the item is in one or more libraries, but only ever as
 *   "watched" (no user has it as "to_watch" or "watching").
 */
type OrphanCategory = "true" | "watched";

/**
 * Unified representation of a downloaded item that no user actively keeps in
 * their library.
 */
type OrphanedDownload = {
  /** Which downloader the item belongs to */
  source: OrphanSource;
  /** Radarr movie id / Sonarr series id, used for deletion */
  serviceId: number;
  /** TMDB id, if known (Sonarr may not always provide one) */
  tmdbId: number | undefined;
  /** Whether the underlying media is a movie or TV series */
  mediaType: "movie" | "tv";
  /** Display title */
  title: string;
  /** Release/first-aired year */
  year: number;
  /** Total size on disk in bytes */
  sizeOnDisk: number;
  /** Which orphan bucket this item belongs to */
  category: OrphanCategory;
};

/**
 * Builds a stable React key / removal key for an orphaned download.
 * @param orphan - The orphaned download
 * @returns A unique string key
 */
function getOrphanKey(orphan: OrphanedDownload): string {
  return `${orphan.source}-${orphan.serviceId}`;
}

/**
 * Formats a byte count into a human-readable string.
 * @param bytes - The number of bytes
 * @returns A formatted size string (e.g. "1.2 GB")
 */
function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }
  const units: string[] = ["B", "KB", "MB", "GB", "TB", "PB"];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, exponent);
  const formatted = exponent === 0 ? value.toFixed(0) : value.toFixed(1);
  return `${formatted} ${units[exponent]}`;
}

/**
 * Classifies a downloaded item into an orphan category, or returns null when
 * the item is not an orphan (actively kept in a library) or is excluded
 * (admin-locked).
 * @param tmdbId - TMDB id of the downloaded item (undefined when unknown)
 * @param libraryTmdbIds - TMDB ids present in any user's library
 * @param activeLibraryTmdbIds - TMDB ids present as to_watch/watching anywhere
 * @param adminLockedTmdbIds - TMDB ids that are admin-locked
 * @returns The orphan category, or null when the item should not be listed
 */
function classifyOrphan(
  tmdbId: number | undefined,
  libraryTmdbIds: Set<number>,
  activeLibraryTmdbIds: Set<number>,
  adminLockedTmdbIds: Set<number>
): OrphanCategory | null {
  // Admin-locked items are never shown.
  if (tmdbId !== undefined && adminLockedTmdbIds.has(tmdbId)) {
    return null;
  }
  // Actively kept by at least one user -> not an orphan.
  if (tmdbId !== undefined && activeLibraryTmdbIds.has(tmdbId)) {
    return null;
  }
  // Without a TMDB id we cannot match a library entry, so treat as a true
  // orphan. Otherwise, if it exists in a library it can only be watched-only
  // (active was excluded above); if not present at all it is a true orphan.
  if (tmdbId === undefined) {
    return "true";
  }
  return libraryTmdbIds.has(tmdbId) ? "watched" : "true";
}

/**
 * Maps a downloaded Radarr movie to an orphaned download record.
 * @param movie - The Radarr movie
 * @param category - The resolved orphan category
 * @returns The orphaned download representation
 */
function radarrMovieToOrphan(
  movie: RadarrMovie,
  category: OrphanCategory
): OrphanedDownload {
  return {
    source: "radarr",
    serviceId: movie.id,
    tmdbId: movie.tmdbId,
    mediaType: "movie",
    title: movie.title,
    year: movie.year,
    sizeOnDisk: movie.statistics.sizeOnDisk,
    category,
  };
}

/**
 * Maps a downloaded Sonarr series to an orphaned download record.
 * @param series - The Sonarr series
 * @param category - The resolved orphan category
 * @returns The orphaned download representation
 */
function sonarrSeriesToOrphan(
  series: SonarrSeries,
  category: OrphanCategory
): OrphanedDownload {
  return {
    source: "sonarr",
    serviceId: series.id,
    tmdbId: series.tmdbId,
    mediaType: "tv",
    title: series.title,
    year: series.year,
    sizeOnDisk: series.statistics.sizeOnDisk,
    category,
  };
}

/**
 * Admin orphaned downloads section component.
 * Lists items downloaded in Radarr/Sonarr that no user actively keeps in their
 * library, split into "true orphans" (in no library) and "watched orphans" (in
 * libraries only as watched), and lets an admin delete them from the downloader
 * (optionally removing the files on disk as well).
 */
export function AdminOrphanedDownloadsSection() {
  const {
    radarrMovies,
    sonarrSeries,
    radarrQueue,
    sonarrQueue,
    refreshRadarrSonarr,
  } = useContext(DataContext);
  const toast = useToast();

  const [libraryTmdbIds, setLibraryTmdbIds] = useState<Set<number>>(new Set());
  const [activeLibraryTmdbIds, setActiveLibraryTmdbIds] = useState<Set<number>>(
    new Set()
  );
  const [adminLockedTmdbIds, setAdminLockedTmdbIds] = useState<Set<number>>(
    new Set()
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [removedKeys, setRemovedKeys] = useState<Set<string>>(new Set());

  // Deletion modal state
  const [deleteTarget, setDeleteTarget] = useState<OrphanedDownload | null>(
    null
  );
  const [deleteFiles, setDeleteFiles] = useState<boolean>(true);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  /**
   * Loads the TMDB ids present in any user's library (all statuses and the
   * active to_watch/watching subset), plus the admin-locked TMDB ids.
   */
  useEffect(() => {
    let isMounted = true;

    const loadExclusionSets = async () => {
      try {
        setLoading(true);
        setError(null);
        const [allItems, adminLocks] = await Promise.all([
          FirestoreService.getAllLibraryItems(),
          FirestoreService.getAdminLockedItems(),
        ]);
        if (!isMounted) {
          return;
        }

        const library = new Set<number>();
        const active = new Set<number>();
        allItems.forEach((item) => {
          library.add(item.tmdbId);
          if (item.status === "to_watch" || item.status === "watching") {
            active.add(item.tmdbId);
          }
        });

        setLibraryTmdbIds(library);
        setActiveLibraryTmdbIds(active);
        setAdminLockedTmdbIds(new Set(adminLocks.map((lock) => lock.tmdbId)));
      } catch (err) {
        if (!isMounted) {
          return;
        }
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Failed to load library data";
        setError(errorMessage);
        ErrorHandler.handle(err, "Load Orphaned Download Exclusions");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadExclusionSets();

    return () => {
      isMounted = false;
    };
  }, []);

  /**
   * Computes all orphaned downloads (with category), excluding admin-locked
   * items and any rows already deleted in this session.
   */
  const orphanedDownloads = useMemo<OrphanedDownload[]>(() => {
    const result: OrphanedDownload[] = [];

    radarrMovies.forEach((movie) => {
      if (
        getMovieDownloadStatus(movie, radarrQueue) !==
        DOWNLOAD_STATUS.DOWNLOADED
      ) {
        return;
      }
      const category = classifyOrphan(
        movie.tmdbId,
        libraryTmdbIds,
        activeLibraryTmdbIds,
        adminLockedTmdbIds
      );
      if (category !== null) {
        result.push(radarrMovieToOrphan(movie, category));
      }
    });

    sonarrSeries.forEach((series) => {
      if (
        getSeriesDownloadStatus(series, sonarrQueue) !==
        DOWNLOAD_STATUS.DOWNLOADED
      ) {
        return;
      }
      const category = classifyOrphan(
        series.tmdbId,
        libraryTmdbIds,
        activeLibraryTmdbIds,
        adminLockedTmdbIds
      );
      if (category !== null) {
        result.push(sonarrSeriesToOrphan(series, category));
      }
    });

    return result
      .filter((orphan) => !removedKeys.has(getOrphanKey(orphan)))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [
    radarrMovies,
    sonarrSeries,
    radarrQueue,
    sonarrQueue,
    libraryTmdbIds,
    activeLibraryTmdbIds,
    adminLockedTmdbIds,
    removedKeys,
  ]);

  /**
   * Determines whether an orphan matches the current search query.
   * @param orphan - The orphaned download
   * @returns True when the orphan should be shown for the current query
   */
  const matchesSearch = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return (orphan: OrphanedDownload): boolean => {
      if (!query) {
        return true;
      }
      const title = orphan.title.toLowerCase();
      const tmdbId = orphan.tmdbId?.toString() ?? "";
      return title.includes(query) || tmdbId.includes(query);
    };
  }, [searchQuery]);

  /** All true orphans (in no library), before search filtering. */
  const trueOrphans = useMemo<OrphanedDownload[]>(
    () => orphanedDownloads.filter((orphan) => orphan.category === "true"),
    [orphanedDownloads]
  );

  /** All watched-only orphans, before search filtering. */
  const watchedOrphans = useMemo<OrphanedDownload[]>(
    () => orphanedDownloads.filter((orphan) => orphan.category === "watched"),
    [orphanedDownloads]
  );

  /**
   * Opens the delete confirmation modal for a given orphan.
   * @param orphan - The orphaned download to delete
   */
  const handleRequestDelete = (orphan: OrphanedDownload) => {
    setDeleteTarget(orphan);
    setDeleteFiles(true);
  };

  /**
   * Closes the delete confirmation modal.
   */
  const handleCloseModal = () => {
    if (isDeleting) {
      return;
    }
    setDeleteTarget(null);
  };

  /**
   * Confirms deletion of the targeted orphan from its downloader.
   */
  const handleConfirmDelete = async () => {
    if (deleteTarget === null || isDeleting) {
      return;
    }

    const target = deleteTarget;
    try {
      setIsDeleting(true);
      setError(null);

      if (target.source === "radarr") {
        await RadarrService.deleteMovie(target.serviceId, deleteFiles);
      } else {
        await SonarrService.deleteSeries(target.serviceId, deleteFiles);
      }

      // Hide the row immediately, then resync downloader data in the background.
      setRemovedKeys((prev) => {
        const next = new Set(prev);
        next.add(getOrphanKey(target));
        return next;
      });
      toast(`"${target.title}" deleted successfully`, "success");
      setDeleteTarget(null);
      await refreshRadarrSonarr();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to delete item";
      setError(errorMessage);
      ErrorHandler.handle(err, "Delete Orphaned Download");
      toast(errorMessage, "error");
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Renders a single orphan row.
   * @param orphan - The orphaned download to render
   * @returns The row element
   */
  const renderOrphanItem = (orphan: OrphanedDownload) => {
    // Only items with a known TMDB id can link to a TMDB page.
    const tmdbUrl =
      orphan.tmdbId !== undefined
        ? TmdbService.getTmdbUrl(orphan.tmdbId, orphan.mediaType)
        : undefined;

    const innerContent = (
      <>
        <div className="admin-orphaned-downloads-section__item-poster admin-orphaned-downloads-section__item-poster--placeholder">
          <i
            className={
              orphan.mediaType === "movie" ? "fas fa-film" : "fas fa-tv"
            }
          />
        </div>
        <div className="admin-orphaned-downloads-section__item-info">
          <p className="admin-orphaned-downloads-section__item-name">
            {orphan.title}
          </p>
          <p className="admin-orphaned-downloads-section__item-details">
            <span className="admin-orphaned-downloads-section__item-type">
              {orphan.mediaType === "movie" ? "Movie" : "TV Series"}
            </span>
            {orphan.year > 0 && (
              <>
                {" • "}
                <span className="admin-orphaned-downloads-section__item-year">
                  {orphan.year}
                </span>
              </>
            )}
          </p>
          <p className="admin-orphaned-downloads-section__item-size">
            {formatBytes(orphan.sizeOnDisk)}
          </p>
        </div>
      </>
    );

    return (
      <div
        key={getOrphanKey(orphan)}
        className="admin-orphaned-downloads-section__item"
      >
        {tmdbUrl ? (
          <a
            href={tmdbUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="admin-orphaned-downloads-section__item-content admin-orphaned-downloads-section__item-content--link"
            title={`Open "${orphan.title}" on TMDB`}
          >
            {innerContent}
          </a>
        ) : (
          <div className="admin-orphaned-downloads-section__item-content">
            {innerContent}
          </div>
        )}
        <button
          type="button"
          className="admin-orphaned-downloads-section__delete btn-secondary"
          onClick={() => handleRequestDelete(orphan)}
          disabled={isDeleting}
          title="Delete from downloader"
        >
          <i className="fas fa-trash" />
          <span>Delete</span>
        </button>
      </div>
    );
  };

  /**
   * Renders an orphan subsection (header, meta, and list/empty states).
   * @param title - Subsection heading
   * @param description - Subsection description
   * @param emptyText - Message shown when the subsection has no orphans
   * @param orphans - All orphans for this subsection (pre-search)
   * @returns The subsection element
   */
  const renderSubsection = (
    title: string,
    description: string,
    emptyText: string,
    orphans: OrphanedDownload[]
  ) => {
    const filtered = orphans.filter(matchesSearch);
    const totalSize = orphans.reduce(
      (sum, orphan) => sum + orphan.sizeOnDisk,
      0
    );

    return (
      <div className="admin-orphaned-downloads-section__subsection">
        <div className="admin-orphaned-downloads-section__subsection-header">
          <h3 className="admin-orphaned-downloads-section__subsection-title">
            {title}
          </h3>
          <span className="admin-orphaned-downloads-section__subsection-meta">
            {orphans.length} {orphans.length === 1 ? "item" : "items"} •{" "}
            {formatBytes(totalSize)}
          </span>
        </div>
        <p className="admin-orphaned-downloads-section__subsection-description">
          {description}
        </p>
        {orphans.length === 0 ? (
          <p className="admin-orphaned-downloads-section__subsection-empty">
            {emptyText}
          </p>
        ) : filtered.length === 0 ? (
          <p className="admin-orphaned-downloads-section__subsection-empty">
            No items match your search
          </p>
        ) : (
          <div className="admin-orphaned-downloads-section__list">
            {filtered.map(renderOrphanItem)}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="admin-orphaned-downloads-section">
        <div className="admin-orphaned-downloads-section__card">
          <h2 className="admin-orphaned-downloads-section__title">
            Orphaned Downloads
          </h2>
          <Spinner size="medium" text="Loading..." centered />
        </div>
      </div>
    );
  }

  const hasAnyOrphans = orphanedDownloads.length > 0;

  return (
    <div className="admin-orphaned-downloads-section">
      <div className="admin-orphaned-downloads-section__card">
        <h2 className="admin-orphaned-downloads-section__title">
          Orphaned Downloads
        </h2>
        <p className="admin-orphaned-downloads-section__description">
          Downloads that no user actively keeps in their library.
        </p>

        {error && (
          <div
            className="admin-orphaned-downloads-section__error"
            role="alert"
          >
            <span className="admin-orphaned-downloads-section__error-icon">
              ⚠
            </span>
            <span className="admin-orphaned-downloads-section__error-text">
              {error}
            </span>
          </div>
        )}

        {hasAnyOrphans && (
          <div className="admin-orphaned-downloads-section__search">
            <input
              type="text"
              className="admin-orphaned-downloads-section__search-input input-primary"
              placeholder="Search by title or TMDB ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search orphaned downloads"
            />
            {searchQuery.trim() !== "" && (
              <button
                type="button"
                className="admin-orphaned-downloads-section__search-clear"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                title="Clear search"
              >
                <i className="fas fa-times" />
              </button>
            )}
          </div>
        )}

        {!hasAnyOrphans ? (
          <div className="admin-orphaned-downloads-section__empty">
            <i className="fas fa-check-circle admin-orphaned-downloads-section__empty-icon" />
            <p className="admin-orphaned-downloads-section__empty-text">
              No orphaned downloads
            </p>
            <p className="admin-orphaned-downloads-section__empty-description">
              Every download is actively kept in at least one user's library
            </p>
          </div>
        ) : (
          <>
            {renderSubsection(
              "True Orphans",
              "Not in any user's library.",
              "No true orphans.",
              trueOrphans
            )}
            {renderSubsection(
              "Watched Orphans",
              "In libraries, but only marked as Watched.",
              "No watched orphans.",
              watchedOrphans
            )}
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={deleteTarget !== null}
        onClose={handleCloseModal}
        title="Delete Orphaned Download"
        danger
        confirmLabel="Delete"
        isProcessing={isDeleting}
        onConfirm={handleConfirmDelete}
        message={
          <div className="admin-orphaned-downloads-section__confirm">
            <p>
              Delete{" "}
              <strong>"{deleteTarget?.title}"</strong> from{" "}
              {deleteTarget?.source === "radarr" ? "Radarr" : "Sonarr"}? This
              action cannot be undone.
            </p>
            <label className="admin-orphaned-downloads-section__confirm-checkbox">
              <input
                type="checkbox"
                checked={deleteFiles}
                onChange={(e) => setDeleteFiles(e.target.checked)}
                disabled={isDeleting}
              />
              <span>Also delete files from disk</span>
            </label>
          </div>
        }
      />
    </div>
  );
}

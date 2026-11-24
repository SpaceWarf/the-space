import { useContext, useEffect, useMemo, useState } from "react";
import { ConfirmModal } from "../../../components/modal";
import { DataContext } from "../../../contexts/DataContext";
import { useToast } from "../../../hooks/useToast";
import { FirestoreService } from "../../../services/firestore";
import { SeerrService } from "../../../services/seerr";
import { TmdbService } from "../../../services/tmdb";
import type { SeerrMedia } from "../../../state/seerr";
import type { Item } from "../../../state/item";
import "../styles/admin-orphaned-downloads-section.scss";
type Orphan = { media: SeerrMedia; title: string; category: "true" | "watched" };
export function AdminOrphanedDownloadsSection(): React.ReactElement {
  const { seerrMedia, seerrError, refreshMedia } = useContext(DataContext);
  const toast = useToast();
  const [orphans, setOrphans] = useState<Orphan[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>("");
  const [target, setTarget] = useState<Orphan | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  useEffect((): (() => void) => {
    let cancelled: boolean = false;
    const load = async (): Promise<void> => {
      setLoading(true);
      try {
        const [library, locks] = await Promise.all([FirestoreService.getAllLibraryItems(), FirestoreService.getAdminLockedItems()]);
        const records: Orphan[] = [];
        const candidates: SeerrMedia[] = seerrMedia.filter((media: SeerrMedia): boolean => ["available", "partial"].includes(media.status) && !locks.some((lock): boolean => lock.tmdbId === media.tmdbId) && !library.some((item: Item): boolean => item.tmdbId === media.tmdbId && item.mediaType === media.mediaType && ["to_watch", "watching"].includes(item.status)));
        for (let offset: number = 0; offset < candidates.length; offset += 5) {
          const batch: Orphan[] = await Promise.all(candidates.slice(offset, offset + 5).map(async (media: SeerrMedia): Promise<Orphan> => {
            let title: string = `${media.mediaType === "movie" ? "Movie" : "TV"} #${media.tmdbId}`;
            try { title = media.mediaType === "movie" ? (await TmdbService.getMovieDetails(media.tmdbId)).title : (await TmdbService.getTvDetails(media.tmdbId)).name; } catch { /* Identity remains visible when metadata is unavailable. */ }
            return { media, title, category: library.some((item: Item): boolean => item.tmdbId === media.tmdbId && item.mediaType === media.mediaType) ? "watched" : "true" };
          }));
          if (cancelled) return;
          records.push(...batch);
        }
        if (!cancelled) { setOrphans(records); setError(null); }
      } catch { if (!cancelled) setError("Unable to check library exclusions. Try refreshing."); }
      finally { if (!cancelled) setLoading(false); }
    };
    void load();
    return (): void => { cancelled = true; };
  }, [seerrMedia]);
  const visible: Orphan[] = useMemo((): Orphan[] => orphans.filter((orphan: Orphan): boolean => orphan.title.toLowerCase().includes(search.toLowerCase())), [orphans, search]);
  const remove = async (): Promise<void> => {
    if (!target || seerrError || error) return;
    setDeleting(true);
    try {
      const result = await SeerrService.deleteMedia({ mediaType: target.media.mediaType, tmdbId: target.media.tmdbId, purpose: "orphan" });
      await refreshMedia();
      if (result.error) throw new Error(result.error);
      setTarget(null);
    } catch (failure) { toast(failure instanceof Error ? failure.message : "Unable to delete media", "error"); }
    finally { setDeleting(false); }
  };
  return <section className="admin-orphaned-downloads-section">
    <div className="admin-orphaned-downloads-section__card">
    <h3 className="admin-orphaned-downloads-section__title">Orphaned downloads</h3>
    <p className="admin-orphaned-downloads-section__description">Available media known to Seerr. This list may not include every file on the server.</p>
    <label className="admin-orphaned-downloads-section__search">Search <input className="admin-orphaned-downloads-section__search-input" value={search} onChange={(event): void => setSearch(event.target.value)} /></label>
    {(seerrError || error) && <p role="status">{seerrError || error} <button type="button" onClick={(): void => { void refreshMedia(); }}>Retry</button></p>}
    {loading ? <p role="status">Loading…</p> : (["true", "watched"] as const).map((category): React.ReactElement => <div className="admin-orphaned-downloads-section__subsection" key={category}>
      <h4 className="admin-orphaned-downloads-section__subsection-title">{category === "true" ? "Not in any library" : "Watched-only libraries"}</h4>
      <ul className="admin-orphaned-downloads-section__list">{visible.filter((orphan: Orphan): boolean => orphan.category === category).map((orphan: Orphan): React.ReactElement => <li className="admin-orphaned-downloads-section__item" key={`${orphan.media.mediaType}:${orphan.media.tmdbId}`}>
        <span className="admin-orphaned-downloads-section__item-name">{orphan.title}</span><span className="admin-orphaned-downloads-section__item-details">{orphan.media.mediaType === "movie" ? "Movie" : "TV series"}</span> <button className="admin-orphaned-downloads-section__delete btn-danger" type="button" disabled={!!seerrError || !!error || deleting} onClick={(): void => setTarget(orphan)}>Delete downloaded media</button>
      </li>)}</ul>
      {!visible.some((orphan: Orphan): boolean => orphan.category === category) && !seerrError && !error && <p>No items in this group.</p>}
    </div>)}
    </div>
    <ConfirmModal isOpen={target !== null} title="Delete downloaded media" message={`Delete ${target?.title ?? "this media"}${target?.media.mediaType === "tv" ? " and all seasons" : ""} from the server? This cannot be undone.`} onConfirm={remove} onClose={(): void => setTarget(null)} isProcessing={deleting} danger />
  </section>;
}

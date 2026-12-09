import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  SavedFilter,
  SavedFilterSnapshot,
} from "../../../state/saved-filter";
import { ConfirmModal } from "../../../components/modal";
import { describeSavedFilter } from "../utils/describeSavedFilter";
import "../styles/saved-filters-bar.scss";

type SavedFiltersBarProps = {
  /** The user's saved filter presets */
  savedFilters: SavedFilter[];
  /** Optional genre id -> name lookup so tooltips show readable genre names */
  genreNamesById?: ReadonlyMap<number, string>;
  /** Applies a saved filter's snapshot to the filter panel */
  onApply: (snapshot: SavedFilterSnapshot) => void;
  /** Deletes a saved filter preset */
  onDelete: (savedFilterId: string) => void;
};

type ChipProps = {
  savedFilter: SavedFilter;
  genreNamesById?: ReadonlyMap<number, string>;
  onApply: (snapshot: SavedFilterSnapshot) => void;
  /** Requests deletion of this chip's saved filter (opens the confirm modal) */
  onRequestDelete: (savedFilter: SavedFilter) => void;
  /** Invoked after applying (closes the More menu when used from it) */
  onApplied?: () => void;
};

/**
 * A single saved-filter chip: apply on click, delete via the trailing button.
 * Hovering shows a tooltip listing the snapshot's saved fields.
 */
function Chip({
  savedFilter,
  genreNamesById,
  onApply,
  onRequestDelete,
  onApplied,
}: ChipProps): ReactNode {
  return (
    <div
      className="saved-filters-bar__chip"
      title={describeSavedFilter(savedFilter.filters, genreNamesById)}
    >
      <button
        type="button"
        className="saved-filters-bar__chip-apply"
        onClick={() => {
          onApply(savedFilter.filters);
          onApplied?.();
        }}
        aria-label={`Apply saved filter "${savedFilter.name}"`}
      >
        <i className="fas fa-filter" aria-hidden="true" />
        <span className="saved-filters-bar__chip-name">
          {savedFilter.name}
        </span>
      </button>
      <button
        type="button"
        className="saved-filters-bar__chip-delete"
        onClick={() => onRequestDelete(savedFilter)}
        aria-label={`Delete saved filter "${savedFilter.name}"`}
        title="Delete saved filter"
      >
        <i className="fas fa-times" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * SavedFiltersBar component
 * Single-row list of saved library filter presets as chips: apply with one
 * click or delete. Chips that cannot fit the row collapse into a "More" pill
 * with a dropdown menu instead of wrapping. Hovering a chip shows a tooltip
 * listing the snapshot's saved fields. The save button lives in the
 * view-controls row (SaveFiltersButton) so activating filters never shifts
 * the page layout.
 */
export function SavedFiltersBar({
  savedFilters,
  genreNamesById,
  onApply,
  onDelete,
}: SavedFiltersBarProps) {
  /**
   * Sorts presets oldest-first (by creation time) so the earliest-saved
   * filter sits at the left end of the row.
   */
  const sortedFilters = useMemo(
    () =>
      [...savedFilters].sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
      ),
    [savedFilters]
  );

  const chipsRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const moreWrapperRef = useRef<HTMLDivElement>(null);
  const [overflowCount, setOverflowCount] = useState(0);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  /** Saved filter awaiting delete confirmation, or null when none is pending */
  const [pendingDelete, setPendingDelete] = useState<SavedFilter | null>(null);

  /**
   * Counts how many chips fit the visible row. Widths come from a hidden
   * measurement row that mirrors the real chips and the "More" pill. When
   * not everything fits, the pill's width (plus inter-item gaps) is reserved
   * before counting, so the overflowed chips land in the dropdown.
   */
  const measureOverflow = useCallback((): void => {
    const chipsEl = chipsRef.current;
    const measureEl = measureRef.current;
    if (!chipsEl || !measureEl) {
      return;
    }
    const available = chipsEl.clientWidth;
    // Unmeasurable container (jsdom, hidden row): keep everything inline
    if (available <= 0) {
      return;
    }
    const gap = parseFloat(getComputedStyle(chipsEl).columnGap) || 0;
    const chipEls = Array.from(
      measureEl.querySelectorAll<HTMLElement>(".saved-filters-bar__chip")
    );
    const moreEl = measureEl.querySelector<HTMLElement>(
      ".saved-filters-bar__more"
    );
    const moreWidth = moreEl?.offsetWidth ?? 0;
    const total = chipEls.length;

    // Everything fits on one line without the pill?
    let fullWidth = 0;
    for (let i = 0; i < total; i++) {
      fullWidth += chipEls[i].offsetWidth + (i > 0 ? gap : 0);
    }
    if (fullWidth <= available) {
      setOverflowCount(0);
      return;
    }

    // Reserve the pill: count the most chips that fit alongside it
    // (k chips + pill = k gaps between items). Always keep at least one
    // chip visible when the row has any width at all, even if the pill
    // technically doesn't fit beside it — an empty row with everything
    // hidden in the menu is worse than a slight overflow.
    let used = 0;
    let fits = 0;
    for (let i = 0; i < total; i++) {
      used += chipEls[i].offsetWidth + gap;
      if (used + moreWidth > available) {
        break;
      }
      fits = i + 1;
    }
    if (fits === 0 && total > 0 && available > 0) {
      fits = 1;
    }
    setOverflowCount(total - fits);
  }, []);

  // Re-measure whenever the preset list changes (names/counts affect widths)
  useLayoutEffect(() => {
    measureOverflow();
  }, [measureOverflow, sortedFilters]);

  // Re-measure when the row is resized (window resize, layout shifts)
  useEffect(() => {
    const chipsEl = chipsRef.current;
    if (!chipsEl || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver((): void => measureOverflow());
    observer.observe(chipsEl);
    return (): void => observer.disconnect();
  }, [measureOverflow]);

  // Close the More menu on outside click or Escape
  useEffect(() => {
    if (!isMoreOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent): void => {
      if (
        moreWrapperRef.current &&
        !moreWrapperRef.current.contains(event.target as Node)
      ) {
        setIsMoreOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return (): void => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMoreOpen]);

  // Hide the bar entirely when there are no presets
  if (sortedFilters.length === 0) {
    return null;
  }

  /**
   * Confirms the pending delete: hands the id to the parent's onDelete
   * (a soft delete; the real-time listener removes the chip) and closes
   * the modal.
   */
  const handleConfirmDelete = (): void => {
    if (pendingDelete) {
      onDelete(pendingDelete.id);
    }
    setPendingDelete(null);
  };

  const visibleFilters = sortedFilters.slice(
    0,
    sortedFilters.length - overflowCount
  );
  const overflowedFilters = sortedFilters.slice(
    sortedFilters.length - overflowCount
  );

  return (
    <div className="saved-filters-bar" role="group" aria-label="Saved filters">
      <div className="saved-filters-bar__chips" ref={chipsRef}>
        {visibleFilters.map((savedFilter) => (
          <Chip
            key={savedFilter.id}
            savedFilter={savedFilter}
            genreNamesById={genreNamesById}
            onApply={onApply}
            onRequestDelete={setPendingDelete}
          />
        ))}
        {/* The "More" pill lives INSIDE the chips container so it flows directly
            after the last chip (same inter-item gap as the chips) instead of
            leaving a dead gap. It is also why the fit check reserves the pill
            width exactly once: the container's clientWidth (the measurement
            source) spans the pill's space, so `used + moreWidth` is correct
            rather than double-counting it. */}
        {overflowCount > 0 && (
          <div className="saved-filters-bar__more-wrapper" ref={moreWrapperRef}>
            <button
              type="button"
              className="saved-filters-bar__more"
              onClick={() => setIsMoreOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={isMoreOpen}
              aria-label={`Show ${overflowCount} more saved filter${overflowCount === 1 ? "" : "s"}`}
            >
              More
              <i
                className={`fas fa-chevron-down saved-filters-bar__more-caret ${
                  isMoreOpen ? "saved-filters-bar__more-caret--open" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {isMoreOpen && (
              <div className="saved-filters-bar__more-menu" role="menu">
                {overflowedFilters.map((savedFilter) => (
                  <Chip
                    key={savedFilter.id}
                    savedFilter={savedFilter}
                    genreNamesById={genreNamesById}
                    onApply={onApply}
                    onRequestDelete={setPendingDelete}
                    onApplied={() => setIsMoreOpen(false)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hidden row mirroring the chips + pill, used to measure widths for
          overflow detection. visibility:hidden keeps layout metrics while
          removing it from the accessibility tree and tab order. */}
      <div className="saved-filters-bar__measure" ref={measureRef}>
        {sortedFilters.map((savedFilter) => (
          <Chip
            key={savedFilter.id}
            savedFilter={savedFilter}
            genreNamesById={genreNamesById}
            onApply={onApply}
            onRequestDelete={setPendingDelete}
          />
        ))}
        <button
          type="button"
          className="saved-filters-bar__more"
          tabIndex={-1}
          aria-hidden="true"
        >
          More
          <i className="fas fa-chevron-down" aria-hidden="true" />
        </button>
      </div>

      {/* Delete confirmation: clicking a chip's X asks first, so a mis-click
          never silently drops a preset. */}
      <ConfirmModal
        isOpen={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="Delete Saved Filter"
        message={
          <>
            Are you sure you want to delete{" "}
            <strong>{pendingDelete?.name}</strong>?
            <br />
            This action cannot be undone.
          </>
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleConfirmDelete}
        danger
      />
    </div>
  );
}
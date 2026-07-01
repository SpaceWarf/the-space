import { Link } from "react-router";
import "./segmented-control.scss";

/**
 * A single segment in a {@link SegmentedControl}.
 */
export type SegmentedControlItem = {
  /** Stable id (matched against `activeId`) */
  id: string;
  /** Segment label */
  label: string;
  /** Route the segment links to */
  to: string;
  /** Optional Font Awesome icon class */
  icon?: string;
};

type SegmentedControlProps = {
  /** Segments to render */
  items: SegmentedControlItem[];
  /** Id of the currently active segment */
  activeId: string;
  /** Accessible label for the control */
  ariaLabel: string;
};

/**
 * SegmentedControl component
 * A pill-style group of linked segments used to switch between closely related
 * views (e.g. Collections vs Rankings within the Lists hub).
 */
export function SegmentedControl({
  items,
  activeId,
  ariaLabel,
}: SegmentedControlProps) {
  return (
    <nav className="segmented-control" aria-label={ariaLabel}>
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <Link
            key={item.id}
            to={item.to}
            className={`segmented-control__item ${
              isActive ? "segmented-control__item--active" : ""
            }`}
            aria-current={isActive ? "page" : undefined}
          >
            {item.icon && <i className={item.icon} aria-hidden="true" />}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

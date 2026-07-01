import "./sort-menu.scss";

/**
 * A single option in a {@link SortMenu}.
 */
export type SortOption<T extends string> = {
  /** Value stored/emitted for this option */
  id: T;
  /** Human-readable label */
  label: string;
};

type SortMenuProps<T extends string> = {
  /** Available sort options */
  options: SortOption<T>[];
  /** Currently selected option id */
  value: T;
  /** Invoked with the newly selected option id */
  onChange: (value: T) => void;
  /** Leading label (default: "Sort") */
  label?: string;
};

/**
 * SortMenu component
 * A compact, accessible sort selector (native select styled as a pill) used in
 * browse toolbars. Kept generic over the option id union.
 */
export function SortMenu<T extends string>({
  options,
  value,
  onChange,
  label = "Sort",
}: SortMenuProps<T>) {
  return (
    <label className="sort-menu">
      <span className="sort-menu__label">
        <i className="fas fa-arrow-down-wide-short" aria-hidden="true" />
        {label}
      </span>
      <select
        className="sort-menu__select"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        aria-label={label}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

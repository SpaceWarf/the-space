/**
 * Whether any filter value is "active" — i.e. differs from its default state.
 *
 * This is the single definition of "a filter is active" used by the Library,
 * List Detail, and Discover filter panels (it drives the reset button's
 * visibility and the "filters active" affordances). Each page passes its filter
 * values in any order; the helper decides activity per value type:
 *
 * - arrays are active when non-empty
 * - strings are active when non-empty after trimming and not the "all" default
 * - anything else (numbers, objects) is active when not null/undefined
 *
 * @param values - The current filter values (one entry per filter)
 * @returns True if at least one filter is active
 */
export function hasAnyActiveFilter(values: readonly unknown[]): boolean {
  return values.some((value: unknown): boolean => {
    if (Array.isArray(value)) {
      return value.length > 0;
    }
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed !== "" && trimmed !== "all";
    }
    return value !== null && value !== undefined;
  });
}
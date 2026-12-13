/**
 * All supported group-by modes, in toolbar order. The union type is derived
 * from this list so a new mode cannot be added without updating the type and
 * the validator together. Kept out of ViewControls.tsx so that component file
 * exports only components (react-refresh boundary).
 */
export const GROUP_BY_MODES = [
  "status",
  "genre",
  "decade",
  "mediaType",
  "none",
] as const;

/** How items are grouped. */
export type GroupByMode = (typeof GROUP_BY_MODES)[number];

/**
 * Type guard for values read from untyped storage (localStorage, Firestore
 * saved-filter documents). Unknown or legacy values are rejected so the caller
 * can fall back to its default grouping mode.
 *
 * @param value - The unvalidated value
 * @returns True when the value is a known group-by mode
 */
export function isGroupByMode(value: unknown): value is GroupByMode {
  return typeof value === "string" && GROUP_BY_MODES.some((mode) => mode === value);
}
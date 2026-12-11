/**
 * UI-related constants
 * Centralized values for consistent UI behavior
 */

export const UI_CONSTANTS = {
  /** Minimum height for clickable elements (accessibility) */
  MIN_TOUCH_TARGET: 44,
  /** Standard header height */
  HEADER_HEIGHT: 56,
  /** Minimum width for modals */
  MODAL_MIN_WIDTH: 400,
  /** Maximum width for modals */
  MODAL_MAX_WIDTH: 800,
  /** Debounce delay for search inputs (ms) */
  DEBOUNCE_DELAY: 300,
  /** Search debounce delay for TMDB search (ms) */
  SEARCH_DEBOUNCE_DELAY: 500,
  /** Animation duration for transitions (ms) */
  ANIMATION_DURATION: 250,
  /** Z-index for modals */
  Z_INDEX_MODAL: 1050,
  /** Z-index for dropdowns */
  Z_INDEX_DROPDOWN: 1000,
  /** Number of preview items to show in the card cover mosaic (2x2 grid) */
  PREVIEW_ITEMS_COUNT: 4,
  /** Maximum number to show in badge before showing "99+" */
  BADGE_MAX_COUNT: 99,
  /** Disabled element opacity */
  DISABLED_OPACITY: 0.6,
  /** Toast auto-dismiss delay (ms) */
  TOAST_AUTO_DISMISS_DELAY: 5000,
  /** Toast animation delay (ms) */
  TOAST_ANIMATION_DELAY: 300,
  /** Success message display duration (ms) */
  SUCCESS_MESSAGE_DURATION: 2000,
  /** Number of entries shown in profile stats ranked lists */
  STATS_TOP_LIST_SIZE: 5,
  /** Number of days covered by the profile stats activity heatmap */
  STATS_HEATMAP_DAYS: 365,
} as const;


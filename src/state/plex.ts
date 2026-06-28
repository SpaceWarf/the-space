/**
 * Plex library metadata response type
 */
export interface PlexLibraryMetadata {
  MediaContainer: {
    size: number;
    totalSize: number;
    Metadata: PlexLibraryItem[];
  };
}

/**
 * A single physical location (folder) backing a Plex library section.
 */
export interface PlexSectionLocation {
  id: number;
  path: string;
}

/**
 * A Plex library section (called a "library" in the Plex UI), e.g. Movies or
 * TV Shows, as returned by the `/library/sections` endpoint.
 */
export interface PlexLibrarySection {
  /** The section identifier used to build per-section URLs (e.g. "1") */
  key: string;
  /** The media kind held by the section */
  type: "movie" | "show" | "artist" | "photo";
  /** The human-readable library title (e.g. "Movies") */
  title: string;
  /** The metadata agent backing the section, when present */
  agent?: string;
  /** The scanner backing the section, when present */
  scanner?: string;
  /** The primary language of the section, when present */
  language?: string;
  /** Unix timestamp (seconds) of the section's last update, when present */
  updatedAt?: number;
  /** Unix timestamp (seconds) of the section's creation, when present */
  createdAt?: number;
  /** The folders backing the section, when present */
  Location?: PlexSectionLocation[];
}

/**
 * Response shape for the Plex `/library/sections` endpoint.
 */
export interface PlexSectionsResponse {
  MediaContainer: {
    size: number;
    title1?: string;
    Directory?: PlexLibrarySection[];
  };
}

/**
 * Plex library item (movie or episode)
 */
export interface PlexLibraryItem {
  ratingKey: string;
  key: string;
  guid: string;
  /**
   * External-id guids for the item (e.g. "tmdb://123", "imdb://tt0090163",
   * "tvdb://7913"). Populated by Plex only when the request includes
   * `includeGuids=1`; the modern Plex agent stores real IDs here rather than in
   * the top-level `guid` (which is a `plex://` identifier).
   */
  Guid?: Array<{ id: string }>;
  type: "movie" | "episode";
  title: string;
  titleSort?: string;
  summary?: string;
  index?: number;
  rating?: number;
  year?: number;
  thumb?: string;
  art?: string;
  duration?: number;
  originallyAvailableAt?: string;
  addedAt: number;
  updatedAt: number;
  Media?: Array<{
    id: number;
    duration: number;
    bitrate: number;
    width?: number;
    height?: number;
    aspectRatio?: number;
    videoCodec?: string;
    videoResolution?: string;
    videoFrameRate?: string;
    audioCodec?: string;
    audioChannels?: number;
    container: string;
    videoProfile?: string;
    Part: Array<{
      id: number;
      key: string;
      duration: number;
      file: string;
      size: number;
      container: string;
      videoProfile?: string;
    }>;
  }>;
  grandparentRatingKey?: string;
  grandparentKey?: string;
  grandparentTitle?: string;
  parentRatingKey?: string;
  parentKey?: string;
  parentIndex?: number;
  parentTitle?: string;
  librarySectionTitle?: string;
  librarySectionID?: number;
  librarySectionKey?: string;
  viewCount?: number;
  lastViewedAt?: number;
  tmdbId?: number;
  imdbId?: string;
}

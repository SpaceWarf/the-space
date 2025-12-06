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
 * Plex library item (movie or episode)
 */
export interface PlexLibraryItem {
  ratingKey: string;
  key: string;
  guid: string;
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
  media?: Array<{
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

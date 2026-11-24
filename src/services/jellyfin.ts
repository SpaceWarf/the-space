
export class JellyfinService {
  static getPlaybackUrl(itemId: string): string {
    const base: string | undefined = import.meta.env.VITE_ENV_JELLYFIN_WEB_URL;
    if (!base) throw new Error("Jellyfin Web URL is not configured.");
    const url: URL = new URL(base);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error("Invalid Jellyfin Web URL.");
    url.search = "";
    url.hash = `/details?id=${encodeURIComponent(itemId)}`;
    return url.toString();
  }

  static reservePlaybackWindow(): Window {
    const target: Window | null = window.open("about:blank", "_blank");
    if (!target) throw new Error("Playback popup was blocked. Allow popups and try again.");
    target.opener = null;
    return target;
  }

  static openForPlayback(itemId: string): void {
    const url: string = this.getPlaybackUrl(itemId);
    this.reservePlaybackWindow().location.replace(url);
  }

}

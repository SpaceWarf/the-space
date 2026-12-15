import axios from "axios";
import { ApiError } from "./errors.js";

const USERNAME_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_REDIRECTS = 3;
const MAX_CONTENT_LENGTH = 2 * 1024 * 1024;
const TIMEOUT = 30000;

interface FetchResult {
  status: number;
  data: string;
  headers: { location?: string };
}

/**
 * Fetches a Letterboxd member's public RSS feed, validating every redirect
 * and refusing off-origin hops. Ported from the `getLetterboxdRss` Cloud
 * Function so the proxy logic stays identical: any failure inside the
 * redirect loop surfaces as `unavailable`, never as a raw upstream error.
 */
export async function fetchLetterboxdRss(username: string): Promise<string> {
  const trimmed = typeof username === "string" ? username.trim() : "";
  if (!USERNAME_PATTERN.test(trimmed))
    throw new ApiError("invalid-argument", "Invalid Letterboxd username.");

  let url = new URL(
    `https://letterboxd.com/${encodeURIComponent(trimmed)}/rss/`,
  );
  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      const result: FetchResult = await axios.get(url.href, {
        timeout: TIMEOUT,
        maxRedirects: 0,
        responseType: "text",
        maxContentLength: MAX_CONTENT_LENGTH,
        validateStatus: (code: number) => code >= 200 && code < 400,
      });
      if (result.status >= 300 && result.status < 400) {
        if (!result.headers.location || redirects === MAX_REDIRECTS)
          throw new Error("Invalid redirect.");
        url = new URL(result.headers.location, url);
        if (
          url.protocol !== "https:" ||
          url.hostname !== "letterboxd.com" ||
          url.port ||
          url.username ||
          url.password ||
          url.search ||
          url.hash ||
          url.pathname !== `/${trimmed}/rss/`
        )
          throw new Error("Untrusted redirect.");
        continue;
      }
      if (typeof result.data !== "string") throw new Error("Invalid feed.");
      return result.data;
    }
  } catch {
    throw new ApiError("unavailable", "Letterboxd feed is unavailable.");
  }
  throw new ApiError("unavailable", "Letterboxd feed is unavailable.");
}
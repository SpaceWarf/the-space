import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import type { AxiosRequestConfig } from "axios";
import { mock } from "node:test";
import { fetchLetterboxdRss } from "../src/letterboxd";
import { ApiError } from "../src/errors";

afterEach(() => mock.restoreAll());

describe("Letterboxd RSS proxy", () => {
  test("refuses URLs and path traversal as invalid-argument", async () => {
    for (const username of ["", "../admin", "https://bad.test", "member/name"])
      await assert.rejects(
        fetchLetterboxdRss(username),
        (error: unknown) =>
          error instanceof ApiError && error.code === "invalid-argument",
      );
  });

  test("fetches the member feed with redirects disabled", async () => {
    const get = mock.method(axios, "get", async (url: string, config: AxiosRequestConfig | undefined) => {
      assert.equal(url, "https://letterboxd.com/member/rss/");
      assert.equal(config?.maxRedirects, 0);
      return { status: 200, data: "<rss />" };
    });
    assert.equal(await fetchLetterboxdRss("member"), "<rss />");
    assert.equal(get.mock.callCount(), 1);
  });

  test("never follows an off-origin redirect", async () => {
    const get = mock.method(axios, "get", async () => ({
      status: 302,
      headers: { location: "https://private-downloader.test" },
    }));
    await assert.rejects(
      fetchLetterboxdRss("member"),
      (error: unknown) => error instanceof ApiError && error.code === "unavailable",
    );
    assert.equal(get.mock.callCount(), 1);
  });

  test("refuses a letterboxd.com redirect to another path", async () => {
    mock.method(axios, "get", async () => ({
      status: 302,
      headers: { location: "https://letterboxd.com/admin/" },
    }));
    await assert.rejects(
      fetchLetterboxdRss("member"),
      (error: unknown) => error instanceof ApiError && error.code === "unavailable",
    );
  });

  test("refuses a redirect loop past the hop limit", async () => {
    mock.method(axios, "get", async () => ({
      status: 302,
      headers: { location: "https://letterboxd.com/member/rss/" },
    }));
    await assert.rejects(
      fetchLetterboxdRss("member"),
      (error: unknown) => error instanceof ApiError && error.code === "unavailable",
    );
  });

  test("network failures surface as unavailable, never raw", async () => {
    mock.method(axios, "get", async () => {
      throw new Error("private-network-detail");
    });
    await assert.rejects(
      fetchLetterboxdRss("member"),
      (error: unknown) =>
        error instanceof ApiError &&
        error.code === "unavailable" &&
        error.message === "Letterboxd feed is unavailable.",
    );
  });
});
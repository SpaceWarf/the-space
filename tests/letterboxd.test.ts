// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { LetterboxdService } from "../src/services/letterboxd";
import { getLetterboxdRss } from "../src/services/functions";
vi.mock("../src/services/functions", (): object => ({ getLetterboxdRss: vi.fn() }));
test("Letterboxd ratings use the fixed username operation", async (): Promise<void> => {
  vi.mocked(getLetterboxdRss).mockResolvedValue('<rss xmlns:tmdb="https://www.themoviedb.org" xmlns:letterboxd="https://letterboxd.com"><channel><item><title>Example</title><tmdb:movieId>123</tmdb:movieId><letterboxd:memberRating>4.0</letterboxd:memberRating><letterboxd:filmTitle>Example</letterboxd:filmTitle><letterboxd:filmYear>2020</letterboxd:filmYear></item></channel></rss>');
  const ratings = await LetterboxdService.getRatings(" member ");
  expect(getLetterboxdRss).toHaveBeenCalledWith("member");
  expect(ratings[0]).toMatchObject({ tmdbId: 123, rating: 4 });
});

import { expect, test } from "vitest";
import {
  decadeYearRange,
  lengthIntervalBounds,
  matchesAnyGenre,
  ratingMinimum,
  releaseYearMatches,
  runtimeInInterval,
} from "../src/components/filters/predicates";
import type { LengthInterval } from "../src/components/filters/types";

const ALL_INTERVALS: readonly LengthInterval[] = [
  "less_than_60",
  "60_90",
  "90_120",
  "more_than_120",
];

test("the length predicate matches the interval labels at every boundary", (): void => {
  // less_than_60 is strict: 60 belongs to 60_90.
  expect(runtimeInInterval(59, "less_than_60")).toBe(true);
  expect(runtimeInInterval(60, "less_than_60")).toBe(false);

  // The middle intervals share their boundaries inclusively.
  expect(runtimeInInterval(60, "60_90")).toBe(true);
  expect(runtimeInInterval(90, "60_90")).toBe(true);
  expect(runtimeInInterval(90, "90_120")).toBe(true);
  expect(runtimeInInterval(120, "90_120")).toBe(true);
  expect(runtimeInInterval(121, "90_120")).toBe(false);

  // more_than_120 is strict: 120 belongs to 90_120 only.
  expect(runtimeInInterval(120, "more_than_120")).toBe(false);
  expect(runtimeInInterval(121, "more_than_120")).toBe(true);
});

test("the TMDB query bounds agree with the predicate for whole-minute runtimes", (): void => {
  // lengthIntervalBounds is the predicate's whole-minute projection for building
  // inclusive TMDB query ranges; this pins the two together at every boundary.
  for (const interval of ALL_INTERVALS) {
    const { start, end } = lengthIntervalBounds(interval);
    for (let runtime = 0; runtime <= 200; runtime += 1) {
      const withinBounds =
        (start === null || runtime >= start) &&
        (end === null || runtime <= end);
      expect(withinBounds).toBe(runtimeInInterval(runtime, interval));
    }
  }
});

test("a year narrows within the decade; a decade spans its ten years", (): void => {
  expect(decadeYearRange(1990)).toEqual({ start: 1990, end: 1999 });

  expect(releaseYearMatches(1994, 1990, null)).toBe(true);
  expect(releaseYearMatches(2000, 1990, null)).toBe(false);

  // The exact year wins over the decade, even when it falls outside it.
  expect(releaseYearMatches(1994, 1990, 1994)).toBe(true);
  expect(releaseYearMatches(2001, 1990, 2001)).toBe(true);

  // No filters: everything matches. An unparseable year (NaN) matches nothing.
  expect(releaseYearMatches(1994, null, null)).toBe(true);
  expect(releaseYearMatches(Number.NaN, 1990, null)).toBe(false);
});

test("the rating filter is a minimum vote average", (): void => {
  expect(ratingMinimum("all")).toBeNull();
  expect(ratingMinimum("7")).toBe(7);
  expect(ratingMinimum("10")).toBe(10);
});

test("the client-side genre filter OR-combines", (): void => {
  expect(matchesAnyGenre([28, 12], [28, 35])).toBe(true);
  expect(matchesAnyGenre([16], [28, 35])).toBe(false);
  expect(matchesAnyGenre([16], [])).toBe(true);
  expect(matchesAnyGenre([], [28])).toBe(false);
});

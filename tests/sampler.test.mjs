import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatPitch,
  semitoneRate,
  sliceBounds,
} from "../src/components/studio/sampler.ts";

test("sliceBounds divides a region into contiguous integer-frame slices", () => {
  const slices = sliceBounds(100, 900, 8);
  assert.equal(slices.length, 8);
  assert.equal(slices[0].start, 100);
  assert.equal(slices.at(-1).end, 900);
  for (let i = 0; i < slices.length; i++) {
    assert.ok(slices[i].end > slices[i].start);
    if (i > 0) assert.equal(slices[i].start, slices[i - 1].end);
  }
});

test("sliceBounds handles uneven totals and ranges shorter than count", () => {
  const uneven = sliceBounds(0, 10, 4);
  assert.deepEqual(
    uneven.map((s) => [s.start, s.end]),
    [
      [0, 3],
      [3, 5],
      [5, 8],
      [8, 10],
    ],
  );
  const tiny = sliceBounds(5, 8, 8);
  assert.equal(tiny.length, 3);
  assert.deepEqual(sliceBounds(10, 10, 4), []);
});

test("semitoneRate computes 12-TET ratios clamped to [-12, +12]", () => {
  assert.equal(semitoneRate(0), 1);
  assert.equal(semitoneRate(12), 2);
  assert.equal(semitoneRate(-12), 0.5);
  assert.equal(semitoneRate(24), 2);
  assert.equal(semitoneRate(-24), 0.5);
  assert.ok(Math.abs(semitoneRate(7) - 1.498307) < 1e-5);
});

test("formatPitch uses typographic minus and zero label", () => {
  assert.equal(formatPitch(0), "0 st");
  assert.equal(formatPitch(5), "+5 st");
  assert.equal(formatPitch(-4), "−4 st");
});

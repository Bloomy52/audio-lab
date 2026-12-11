import { test } from "node:test";
import assert from "node:assert/strict";
import {
  JOIN_FLOOR_DB,
  joinStep,
  joinWindow,
  stepDb,
  largestNearbyStep,
} from "../src/components/studio/loopJoin.ts";

const ramp = (n) => Float32Array.from({ length: n }, (_, i) => i / 100);
const sine = (n, period) =>
  Float32Array.from({ length: n }, (_, i) =>
    Math.sin((2 * Math.PI * i) / period),
  );

test("the window takes frames before the exclusive end and from the start", () => {
  const { before, after } = joinWindow([ramp(100)], 10, 50, 5);
  assert.deepEqual(
    [...before[0]].map((v) => Math.round(v * 100)),
    [45, 46, 47, 48, 49],
  );
  assert.deepEqual(
    [...after[0]].map((v) => Math.round(v * 100)),
    [10, 11, 12, 13, 14],
  );
});

test("a loop shorter than the window uses the whole loop on each side", () => {
  const { before, after } = joinWindow([ramp(100)], 10, 13, 50);
  assert.equal(before[0].length, 3);
  assert.equal(after[0].length, 3);
});

test("a loop of whole periods has no step; a half period has a large one", () => {
  const d = sine(1000, 100);
  // Start 0 to end 400: the sample after 399 would be 400, which equals 0.
  assert.ok(joinStep([d], 0, 400) < 0.07);
  assert.ok(joinStep([d], 25, 475) > 1.9); // peak (25) after trough (474)
});

test("the step is the largest of any channel", () => {
  const quiet = new Float32Array([0, 0, 0, 0]);
  const loud = new Float32Array([0.5, 0, 0, -0.25]);
  assert.equal(joinStep([quiet, loud], 0, 4), 0.75);
});

test("the largest nearby step excludes the join itself", () => {
  // Steps of 0.01 everywhere, except one big jump across the join.
  const d = ramp(100);
  const nearby = largestNearbyStep([d], 0, 100, 10);
  assert.ok(Math.abs(nearby - 0.01) < 1e-6);
  assert.ok(joinStep([d], 0, 100) > 0.98);
});

test("a seamless loop's step matches the largest nearby; a broken one exceeds it", () => {
  const d = sine(1000, 100);
  const seamless = joinStep([d], 0, 400);
  assert.ok(seamless <= largestNearbyStep([d], 0, 400, 50) + 1e-6);
  const broken = joinStep([d], 25, 475);
  assert.ok(broken > 10 * largestNearbyStep([d], 25, 475, 50));
});

test("steps convert to dBFS with a floor", () => {
  assert.equal(stepDb(1), 0);
  assert.ok(Math.abs(stepDb(0.01) - -40) < 1e-9);
  assert.equal(stepDb(0), JOIN_FLOOR_DB);
});

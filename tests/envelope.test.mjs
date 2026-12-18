import { test } from "node:test";
import assert from "node:assert/strict";
import { envelopes, peakRange } from "../src/components/waveform/envelope.ts";

test("peakRange ignores samples outside the range that share a cached block", () => {
  // A silent loop [1000, 100050) preceded by an impulse at frame 999.
  const data = new Float32Array(120000);
  data[999] = 1;
  const levels = envelopes(data);
  const framesPerPx = (100050 - 1000) / 600;
  const first = peakRange(
    levels,
    data,
    1000,
    1000 + Math.ceil(framesPerPx),
    framesPerPx,
  );
  assert.equal(first.max, 0);
  const whole = peakRange(levels, data, 1000, 100050, 1e9);
  assert.equal(whole.max, 0);
});

test("peakRange still finds peaks inside the range, at the edges and in whole blocks", () => {
  const data = new Float32Array(10000);
  data[1001] = 0.5;
  data[5000] = -0.75;
  data[8999] = 0.875;
  const levels = envelopes(data);
  assert.deepEqual(peakRange(levels, data, 1001, 9000, 512), {
    min: -0.75,
    max: 0.875,
  });
  assert.deepEqual(peakRange(levels, data, 1002, 8999, 512), {
    min: -0.75,
    max: 0,
  });
});

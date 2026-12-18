import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SIGNAL_FLOOR_DB,
  analyzeRegion,
  formatSignalDb,
  formatSigned,
  risingTriggerIndex,
} from "../src/components/studio/signalStats.ts";

test("analyzeRegion computes Peak, RMS, crest factor, DC offset, and tempo", () => {
  const rate = 48000;
  // 2 seconds of 440 Hz sine at 0.5 amplitude (-6.02 dBFS peak, -9.03 dBFS RMS)
  const samples = Float32Array.from(
    { length: rate * 2 },
    (_, i) => Math.sin((i * 2 * Math.PI * 440) / rate) * 0.5,
  );
  const stats = analyzeRegion([samples, samples], 0, samples.length, rate);
  assert.ok(Math.abs(stats.peakDb - -6.02) < 0.05);
  assert.ok(Math.abs(stats.rmsDb - -9.03) < 0.05);
  assert.ok(Math.abs(stats.crestDb - 3.01) < 0.05);
  assert.ok(Math.abs(stats.dcOffset) < 1e-4);
  assert.equal(stats.periodLabel, "120.0 BPM (4/4)");
});

test("analyzeRegion reports DC offset and single-cycle frequency for short loops", () => {
  const rate = 48000;
  // 100 samples at 48 kHz = 480 Hz cycle, offset by +0.25
  const ch = Float32Array.from({ length: 100 }, () => 0.25);
  const stats = analyzeRegion([ch], 0, 100, rate);
  assert.ok(Math.abs(stats.dcOffset - 0.25) < 1e-6);
  assert.equal(stats.periodLabel, "480.0 Hz");

  const silent = analyzeRegion([new Float32Array(10)], 0, 10, rate);
  assert.equal(silent.peakDb, SIGNAL_FLOOR_DB);
  assert.equal(silent.rmsDb, SIGNAL_FLOOR_DB);
});

test("risingTriggerIndex locks onto first upward zero crossing", () => {
  const data = Float32Array.from([0.5, 0.2, -0.3, -0.1, 0.2, 0.4, -0.2, 0.1]);
  assert.equal(risingTriggerIndex(data, 3), 4);
  assert.equal(risingTriggerIndex(Float32Array.from([0.1, 0.2, 0.3]), 2), 0);
});

test("formatters render typographic minus and zero handling", () => {
  assert.equal(formatSignalDb(-96), "−96.0 dBFS");
  assert.equal(formatSignalDb(-6.04), "−6.0 dBFS");
  assert.equal(formatSigned(0.0001), "0.000");
  assert.equal(formatSigned(0.25), "+0.250");
  assert.equal(formatSigned(-0.125), "−0.125");
});

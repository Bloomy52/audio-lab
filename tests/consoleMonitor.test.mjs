import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DIM_GAIN,
  effectiveMonitorGain,
  formatCorrelation,
  formatPeakHold,
  phaseCorrelation,
} from "../src/components/studio/monitorRouting.ts";

test("effectiveMonitorGain applies Mute and -15 dB Dim", () => {
  assert.equal(effectiveMonitorGain(0.8, false, false), 0.8);
  assert.equal(effectiveMonitorGain(0.8, false, true), 0);
  assert.equal(effectiveMonitorGain(0.8, true, true), 0);
  assert.ok(Math.abs(effectiveMonitorGain(1, true, false) - DIM_GAIN) < 1e-6);
  assert.ok(Math.abs(20 * Math.log10(DIM_GAIN) - -15) < 1e-6);
});

test("phaseCorrelation measures +1 in-phase, -1 out-of-phase, 0 orthogonal, null silence", () => {
  const a = Float32Array.from([0.5, -0.5, 0.5, -0.5]);
  const b = Float32Array.from([0.5, -0.5, 0.5, -0.5]);
  const inv = Float32Array.from([-0.5, 0.5, -0.5, 0.5]);
  const ortho = Float32Array.from([0.5, 0.5, -0.5, -0.5]);
  const zero = Float32Array.from([0, 0, 0, 0]);

  assert.ok(Math.abs(phaseCorrelation(a, b) - 1) < 1e-6);
  assert.ok(Math.abs(phaseCorrelation(a, inv) - -1) < 1e-6);
  assert.ok(Math.abs(phaseCorrelation(a, ortho)) < 1e-6);
  assert.equal(phaseCorrelation(zero, zero), null);
});

test("formatters render correlation and peak hold values cleanly", () => {
  assert.equal(formatCorrelation(null), "—");
  assert.equal(formatCorrelation(1), "+1.00");
  assert.equal(formatCorrelation(-0.75), "−0.75");
  assert.equal(formatCorrelation(0.001), "0.00");
  assert.equal(formatPeakHold(-48), "−∞");
  assert.equal(formatPeakHold(-6.04), "−6.0 dB");
});

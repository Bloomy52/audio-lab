import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FLOOR_DB,
  SEGMENTS,
  litSegments,
  silentChannel,
  step,
  toDb,
  zoneOf,
} from "../src/components/studio/meter.ts";

test("levels convert to dBFS with a floor", () => {
  assert.equal(toDb(1), 0);
  assert.ok(Math.abs(toDb(0.5) - -6.02) < 0.01);
  assert.equal(toDb(0), FLOOR_DB);
  assert.equal(toDb(1e-9), FLOOR_DB);
});

test("segments: none at the floor, all at full scale, green/amber/red zones", () => {
  assert.equal(litSegments(FLOOR_DB), 0);
  assert.equal(litSegments(0), SEGMENTS);
  assert.equal(litSegments(3), SEGMENTS); // above full scale still tops out
  assert.equal(litSegments(-6), 21);
  const zones = Array.from({ length: SEGMENTS }, (_, i) => zoneOf(i));
  assert.equal(zones.filter((z) => z === "high").length, 2); // above -3 dB
  assert.equal(zones.filter((z) => z === "mid").length, 4); // -12 to -3 dB
  assert.equal(zones.at(-1), "high");
  assert.equal(zones[0], "low");
});

test("the bar rises at once and falls at 24 dB per second", () => {
  let c = step(silentChannel(), -6, 0.016);
  assert.equal(c.db, -6);
  c = step(c, FLOOR_DB, 0.5);
  assert.equal(c.db, -18);
  c = step(c, FLOOR_DB, 10);
  assert.equal(c.db, FLOOR_DB);
});

test("the peak holds for a second, then falls", () => {
  let c = step(silentChannel(), -3, 0.016);
  c = step(c, FLOOR_DB, 0.9);
  assert.equal(c.peakDb, -3); // still held
  c = step(c, FLOOR_DB, 0.2); // past one second: falls 4.8 dB
  assert.ok(Math.abs(c.peakDb - -7.8) < 1e-9);
  c = step(c, 0, 0.016); // a new, higher peak resets the hold
  assert.deepEqual(c, { db: 0, peakDb: 0, heldSec: 0 });
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { niceFrames, rulerTicks } from "../src/components/waveform/ruler.ts";

test("niceFrames rounds up to whole 1/2/5 steps and never below one frame", () => {
  assert.equal(niceFrames(0.2), 1);
  assert.equal(niceFrames(1), 1);
  assert.equal(niceFrames(1.1), 2);
  assert.equal(niceFrames(3), 5);
  assert.equal(niceFrames(7), 10);
  assert.equal(niceFrames(48000), 50000);
  assert.equal(niceFrames(96001), 100000);
});

test("whole 8 s track at 1000 px: one-second steps, labels at least 110 px apart", () => {
  const t = rulerTicks(0, 8, 1000, 48000);
  // 384 frames/px × 110 px = 0.88 s → 1 s steps = 48,000 frames (125 px).
  assert.equal(t.stepFrames, 48000);
  assert.deepEqual(t.major.slice(0, 3), [0, 48000, 96000]);
  assert.equal(t.major.at(-1), 384000);
  assert.ok(t.minor.length > 0);
  assert.ok(t.minor.every((f) => f % 48000 !== 0));
  assert.equal(t.decimals, 0);
});

test("44.1 kHz deep zoom falls back to round frame steps with enough decimals", () => {
  // 0.1 s across 1000 px: 4.41 frames/px × 110 = 485 frames. The seconds step
  // (0.02 s) is 882 frames, a whole number, so it is used.
  assert.equal(rulerTicks(0, 0.1, 1000, 44100).stepFrames, 882);
  // 0.01 s across 1000 px: 48.5 frames raw → 0.002 s = 88.2 frames, not whole,
  // so a 50-frame step (0.001134 s, 113 px apart) is used instead.
  const t = rulerTicks(0, 0.01, 1000, 44100);
  assert.equal(t.stepFrames, 50);
  assert.ok(t.decimals >= 4);
});

test("deep zoom keeps every tick on a whole frame", () => {
  // 0.002 s visible across 1000 px: under a tenth of a frame per pixel.
  const t = rulerTicks(1.000005, 0.002, 1000, 48000);
  assert.ok(t.stepFrames >= 1);
  for (const f of [...t.major, ...t.minor]) assert.ok(Number.isInteger(f));
  assert.ok(t.major.every((f) => f >= 48000 && f <= 48097));
  assert.ok(t.decimals <= 6);
});

test("ticks start at the first visible frame when panned", () => {
  const t = rulerTicks(2.5, 1, 800, 44100);
  assert.ok(t.major[0] >= 2.5 * 44100);
  assert.ok(t.major.at(-1) <= 3.5 * 44100);
});

test("time labels step past handles they would overlap, and only those", async () => {
  const { clearOf } = await import("../src/components/waveform/ruler.ts");
  // Instrument's In jaw at frame 0 covers [0, 12]: the "0 s" label moves past it.
  assert.equal(
    clearOf(4.5, 20, [
      [-1, 1],
      [0, 12],
    ]),
    15,
  );
  // A plain handle line at 0 leaves the label where it was.
  assert.equal(clearOf(4.5, 20, [[-1, 1]]), 4.5);
  // A line through the middle of a label pushes it past the line.
  assert.equal(clearOf(100, 30, [[109, 111]]), 114);
  // Clearing one handle can land on the next; it steps past both.
  assert.equal(
    clearOf(100, 30, [
      [129, 131],
      [109, 111],
    ]),
    134,
  );
});

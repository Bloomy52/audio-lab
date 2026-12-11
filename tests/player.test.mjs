import { test } from "node:test";
import assert from "node:assert/strict";
import { AudioStudioPlayer } from "../src/utils/audioPlayer.ts";
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
class Context {
  currentTime = 0;
  state = "running";
  destination = {};
  closed = false;
  nodes = [];
  async resume() {}
  createGain() {
    return {
      gain: { value: 1, setTargetAtTime() {} },
      connect() {},
      disconnect() {},
    };
  }
  createBufferSource() {
    const s = {
      onended: null,
      start() {},
      stop() {},
      connect() {},
      disconnect() {},
    };
    this.nodes.push(s);
    return s;
  }
  async close() {
    this.closed = true;
  }
}
globalThis.AudioContext = Context;
test("disabling loop after playback has wrapped keeps actual position", async () => {
  const p = new AudioStudioPlayer();
  p.loadBuffer({ duration: 10 }, 2, 4);
  await p.play();
  const ctx = p.getContext();
  ctx.currentTime = 5;
  assert.equal(p.getCurrentTime(), 3);
  p.setLooping(false);
  await Promise.resolve();
  assert.equal(p.getCurrentTime(), 3);
  ctx.currentTime = 6;
  assert.equal(p.getCurrentTime(), 4);
  p.dispose();
  assert.equal(ctx.closed, true);
});
test("editing loop while playing rebases playback clock", async () => {
  const p = new AudioStudioPlayer();
  p.loadBuffer({ duration: 10 }, 2, 4);
  await p.play();
  p.getContext().currentTime = 5;
  assert.equal(p.getCurrentTime(), 3);
  p.setLoopPoints(6, 8);
  await Promise.resolve();
  assert.equal(p.getCurrentTime(), 3);
  p.getContext().currentTime = 6;
  assert.equal(p.getCurrentTime(), 4);
  p.pause();
  await p.play();
  assert.equal(p.getCurrentTime(), 4);
  p.dispose();
});
test("disposed pending playback cannot restart audio", async () => {
  const p = new AudioStudioPlayer();
  p.loadBuffer({ duration: 1 });
  const ctx = p.getContext();
  const pending = p.play();
  p.dispose();
  await pending;
  assert.equal(p.getIsPlaying(), false);
  assert.equal(ctx.nodes.length, 0);
});

// Metering fakes: each analyser reports the level the test sets for its
// channel as one sample of an otherwise silent window.
Context.prototype.createChannelSplitter = function () {
  return {
    connect(node, channel) {
      node.channel = channel;
    },
    disconnect() {},
  };
};
Context.prototype.createAnalyser = function () {
  const ctx = this;
  const analyser = {
    fftSize: 0,
    disconnected: false,
    connect() {},
    disconnect() {
      analyser.disconnected = true;
    },
    getFloatTimeDomainData(out) {
      out.fill(0);
      out[7] = ctx.levels?.[analyser.channel] ?? 0;
    },
  };
  (ctx.analysers ??= []).push(analyser);
  return analyser;
};

test("levels are zero until metering starts, then report each channel's peak", async () => {
  const p = new AudioStudioPlayer();
  p.loadBuffer({ duration: 10, numberOfChannels: 2 });
  await p.play();
  const ctx = p.getContext();
  ctx.levels = [0.5, -0.25];
  assert.deepEqual(p.getLevels(), [0, 0]);
  p.enableMetering();
  p.enableMetering(); // a second call adds nothing
  assert.equal(ctx.analysers.length, 2);
  assert.deepEqual(p.getLevels(), [0.5, 0.25]);
  p.pause();
  assert.deepEqual(p.getLevels(), [0, 0]);
  p.dispose();
  assert.ok(ctx.analysers.every((a) => a.disconnected));
});

test("mono audio reports a single level", async () => {
  const p = new AudioStudioPlayer();
  p.loadBuffer({ duration: 10, numberOfChannels: 1 });
  p.enableMetering();
  await p.play();
  p.getContext().levels = [0.75, 0.5];
  assert.deepEqual(p.getLevels(), [0.75]);
  p.dispose();
});

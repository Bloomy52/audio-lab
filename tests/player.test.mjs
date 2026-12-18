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
      gain: {
        value: 1,
        setTargetAtTime(v) {
          this.value = v;
        },
      },
      connect() {},
      disconnect() {},
    };
  }
  createBufferSource() {
    const s = {
      playbackRate: { value: 1 },
      startArgs: null,
      onended: null,
      start(...args) {
        s.startArgs = args;
      },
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
Context.prototype.createChannelMerger = function () {
  return { connect() {}, disconnect() {} };
};
Context.prototype.createAnalyser = function () {
  const ctx = this;
  const analyser = {
    fftSize: 0,
    frequencyBinCount: 1024,
    disconnected: false,
    connect() {},
    disconnect() {
      analyser.disconnected = true;
    },
    getFloatTimeDomainData(out) {
      out.fill(0);
      out[7] = ctx.levels?.[analyser.channel] ?? 0;
    },
    getFloatFrequencyData(out) {
      out.fill(-60);
      out[10] = ctx.spectrumPeak ?? -12;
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

test("setPlaybackRate scales playback clock and live source rate", async () => {
  const p = new AudioStudioPlayer();
  p.loadBuffer({ duration: 10 }, 0, 10);
  p.setPlaybackRate(2);
  await p.play();
  const ctx = p.getContext();
  assert.equal(ctx.nodes[0].playbackRate.value, 2);
  ctx.currentTime = 1.5;
  assert.equal(p.getCurrentTime(), 3);
  p.setPlaybackRate(0.5);
  assert.equal(ctx.nodes[0].playbackRate.value, 0.5);
  ctx.currentTime = 3.5;
  assert.equal(p.getCurrentTime(), 4);
  p.dispose();
});

test("playSlice triggers a bounded non-looped segment", async () => {
  const p = new AudioStudioPlayer();
  p.loadBuffer({ duration: 10 }, 0, 10);
  await p.playSlice(2, 3.5);
  const ctx = p.getContext();
  assert.equal(ctx.nodes.length, 1);
  assert.equal(ctx.nodes[0].loop, false);
  assert.deepEqual(ctx.nodes[0].startArgs, [0, 2, 1.5]);
  ctx.currentTime = 5;
  assert.equal(p.getCurrentTime(), 3.5);
  p.dispose();
});

test("getWaveformScope and getSpectrum read channel 1 analyser while playing", async () => {
  const p = new AudioStudioPlayer();
  p.loadBuffer({ duration: 10, numberOfChannels: 2, sampleRate: 48000 });
  p.enableMetering();
  assert.equal(p.getWaveformScope()[7], 0);
  assert.equal(p.getSpectrum().bins[10], -120);

  await p.play();
  const ctx = p.getContext();
  ctx.levels = [0.75, 0.25];
  ctx.spectrumPeak = -9;
  assert.equal(p.getWaveformScope()[7], 0.75);
  const spec = p.getSpectrum();
  assert.equal(spec.bins[10], -9);
  assert.equal(spec.sampleRate, 48000);
  p.dispose();
});

test("monitor dim, mute, mode routing, and stereo phase correlation", async () => {
  const p = new AudioStudioPlayer();
  p.loadBuffer({ duration: 10, numberOfChannels: 2, sampleRate: 48000 });
  p.enableMetering();
  await p.play();
  const ctx = p.getContext();
  ctx.levels = [0.5, 0.5];
  assert.ok(Math.abs(p.getCorrelation() - 1) < 1e-6);

  ctx.levels = [0.5, -0.5];
  assert.ok(Math.abs(p.getCorrelation() - -1) < 1e-6);

  p.setDim(true);
  assert.ok(p.gain.gain.value < 0.2 && p.gain.gain.value > 0.17);
  p.setMuted(true);
  assert.equal(p.gain.gain.value, 0);
  p.setMuted(false);
  p.setDim(false);
  assert.equal(p.gain.gain.value, 1);

  p.setMonitorMode("mono");
  assert.deepEqual(
    p.matrixGains.map((g) => g.gain.value),
    [0.5, 0.5, 0.5, 0.5],
  );
  p.setMonitorMode("left");
  assert.deepEqual(
    p.matrixGains.map((g) => g.gain.value),
    [1, 1, 0, 0],
  );
  p.setMonitorMode("right");
  assert.deepEqual(
    p.matrixGains.map((g) => g.gain.value),
    [0, 0, 1, 1],
  );
  p.dispose();
});

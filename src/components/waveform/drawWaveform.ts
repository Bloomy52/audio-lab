import type { Envelope } from "./envelope";
import { rulerTicks } from "./ruler";
import type { WaveformTheme } from "./theme";

/** Height of the time band above the channels, plain and with the ruler. */
const TIME_BAND = 24;
const RULER_BAND = 36;

export interface WaveformView {
  buffer: AudioBuffer;
  /** One envelope pyramid per channel. */
  cache: Envelope[][];
  width: number;
  height: number;
  dpr: number;
  /** First visible second, and how many seconds are visible. */
  origin: number;
  visible: number;
  currentTimeSec: number;
  loopStartSec: number;
  loopEndSec: number;
  theme: WaveformTheme;
  /** Draw the frame ruler (seconds and frame numbers) in the time band. */
  ruler: boolean;
}

export function drawWaveform(
  ctx: CanvasRenderingContext2D,
  {
    buffer,
    cache,
    width: w,
    height: h,
    dpr,
    origin,
    visible,
    currentTimeSec,
    loopStartSec,
    loopEndSec,
    theme,
    ruler,
  }: WaveformView,
): HandleTab[] {
  const tabs: HandleTab[] = [];
  const tx = (t: number) => ((t - origin) / visible) * w;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, w, h);
  const top = ruler ? RULER_BAND : TIME_BAND;
  if (ruler)
    drawRuler(ctx, { w, h, top, origin, visible, theme }, buffer.sampleRate);
  else drawTimeGrid(ctx, { w, h, top, origin, visible, theme });
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const bandTop = top + (ch * (h - top)) / buffer.numberOfChannels;
    const height = (h - top) / buffer.numberOfChannels;
    const mid = bandTop + height / 2;
    const data = buffer.getChannelData(ch);
    const perPixel = (visible * buffer.sampleRate) / w;
    const level = cache[ch].filter((l) => l.step <= perPixel).at(-1);
    ctx.strokeStyle = theme.channels[ch === 0 ? 0 : 1];
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const first = Math.max(
        0,
        Math.floor((origin + (x / w) * visible) * buffer.sampleRate),
      );
      const last = Math.min(
        buffer.length,
        Math.max(
          first + 1,
          Math.ceil((origin + ((x + 1) / w) * visible) * buffer.sampleRate),
        ),
      );
      let min = 1,
        max = -1;
      if (level) {
        for (
          let b = Math.floor(first / level.step);
          b <=
          Math.min(level.min.length - 1, Math.floor((last - 1) / level.step));
          b++
        ) {
          min = Math.min(min, level.min[b]);
          max = Math.max(max, level.max[b]);
        }
      } else {
        for (let i = first; i < last; i++) {
          min = Math.min(min, data[i]);
          max = Math.max(max, data[i]);
        }
      }
      if (min <= max) {
        ctx.moveTo(x, mid - max * height * 0.42);
        ctx.lineTo(x, mid - min * height * 0.42 + 0.5);
      }
    }
    ctx.stroke();
  }
  const a = tx(loopStartSec),
    b = tx(loopEndSec);
  ctx.fillStyle = theme.outsideLoop;
  ctx.fillRect(0, top, Math.max(0, a), h - top);
  ctx.fillRect(Math.max(0, b), top, w - Math.max(0, b), h - top);
  // Each handle is a line with a labelled tab just below the time band. The
  // In tab opens into the loop to the right, the Out tab to the left, and
  // both stay inside the canvas at the edges.
  // A handle scrolled out of view is not drawn, rather than pinned to an edge.
  ctx.font = `600 10px ${theme.font}`;
  for (const [x, color, label, side, handle] of [
    [a, theme.loopIn, "IN", 1, "start"],
    [b, theme.loopOut, "OUT", -1, "end"],
  ] as const) {
    if (x < -1 || x > w + 1) continue;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    const tabW = ctx.measureText(label).width + 12;
    const tabX = Math.max(0, Math.min(w - tabW, side > 0 ? x : x - tabW));
    ctx.fillStyle = color;
    ctx.fillRect(tabX, top, tabW, 16);
    tabs.push({ handle, x: tabX, y: top, w: tabW, h: 16 });
    ctx.fillStyle = theme.loopInk;
    ctx.fillText(label, tabX + 6, top + 12);
  }
  ctx.lineWidth = 1;
  // Channel labels go last, bottom-left of each band and clear of the handle
  // tabs at the top. A handle line crossing a label moves it to the right.
  ctx.font = `11px ${theme.font}`;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const height = (h - top) / buffer.numberOfChannels;
    const label = buffer.numberOfChannels === 1 ? "Mono" : `Channel ${ch + 1}`;
    const labelW = ctx.measureText(label).width;
    let x = 8;
    for (const handle of [a, b].sort((p, q) => p - q))
      if (handle > x - 6 && handle < x + labelW + 6) x = handle + 8;
    ctx.fillStyle = theme.channelLabel;
    ctx.fillText(label, x, top + (ch + 1) * height - 7);
  }
  ctx.strokeStyle = theme.playhead;
  const pos = tx(currentTimeSec);
  ctx.beginPath();
  ctx.moveTo(pos, 0);
  ctx.lineTo(pos, h);
  ctx.stroke();
  return tabs;
}

/** Where a loop handle's tab was drawn, in CSS pixels, for hit testing. */
export interface HandleTab {
  handle: "start" | "end";
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Band {
  w: number;
  h: number;
  /** Height of the time band; channels start below it. */
  top: number;
  origin: number;
  visible: number;
  theme: WaveformTheme;
}

/**
 * Plain time band: grid lines on round time steps at least 80 px apart, so
 * labels never collide however narrow the canvas is.
 */
function drawTimeGrid(
  ctx: CanvasRenderingContext2D,
  { w, h, origin, visible, theme }: Band,
) {
  const tx = (t: number) => ((t - origin) / visible) * w;
  const step = gridStep(visible, w, 80);
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  ctx.font = `11px ${theme.font}`;
  for (
    let t = Math.ceil(origin / step) * step;
    t <= origin + visible;
    t += step
  ) {
    const x = Math.round(tx(t)) + 0.5;
    ctx.strokeStyle = theme.grid;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    const label = `${t.toFixed(decimals)}s`;
    if (x + 4 + ctx.measureText(label).width > w) continue;
    ctx.fillStyle = theme.timeLabel;
    ctx.fillText(label, x + 4, 14);
  }
}

/**
 * Frame ruler: a band with major ticks labelled in seconds and, below that,
 * the frame number; minor ticks between; grid lines continue down through
 * the channels from each major tick.
 */
function drawRuler(
  ctx: CanvasRenderingContext2D,
  { w, h, top, origin, visible, theme }: Band,
  sampleRate: number,
) {
  const fx = (frame: number) =>
    Math.round(((frame / sampleRate - origin) / visible) * w) + 0.5;
  const { major, minor, decimals } = rulerTicks(origin, visible, w, sampleRate);
  ctx.fillStyle = theme.rulerBackground;
  ctx.fillRect(0, 0, w, top);
  ctx.strokeStyle = theme.timeLabel;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  for (const f of minor) {
    const x = fx(f);
    ctx.moveTo(x, top - 5);
    ctx.lineTo(x, top);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  for (const f of major) {
    const x = fx(f);
    ctx.strokeStyle = theme.grid;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.strokeStyle = theme.timeLabel;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, top);
    ctx.stroke();
    const seconds = `${(f / sampleRate).toFixed(decimals)} s`;
    const frames = f.toLocaleString();
    ctx.font = `11px ${theme.font}`;
    const width = Math.max(
      ctx.measureText(seconds).width,
      ctx.measureText(frames).width,
    );
    if (x + 4 + width > w) continue;
    ctx.fillStyle = theme.timeLabel;
    ctx.fillText(seconds, x + 4, 13);
    ctx.font = `10px ${theme.font}`;
    ctx.globalAlpha = 0.75;
    ctx.fillText(frames, x + 4, 27);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = theme.grid;
  ctx.beginPath();
  ctx.moveTo(0, top - 0.5);
  ctx.lineTo(w, top - 0.5);
  ctx.stroke();
}

/** The smallest 1/2/5 × 10^n step (seconds) that keeps grid lines `minPx` apart. */
export function gridStep(visibleSec: number, widthPx: number, minPx: number) {
  const raw = (visibleSec * minPx) / Math.max(1, widthPx);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) if (m * magnitude >= raw) return m * magnitude;
  return 10 * magnitude;
}

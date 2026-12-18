import { peakRange, type Envelope } from "./envelope";
import { clearOf, rulerTicks, type Span } from "./ruler";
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
  /** Optional sampler slices to mark inside the loop. */
  slices?: readonly { startSec: number; endSec: number }[];
  activeSlice?: number | null;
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
    slices,
    activeSlice,
  }: WaveformView,
): HandleTab[] {
  const tabs: HandleTab[] = [];
  const tx = (t: number) => ((t - origin) / visible) * w;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, w, h);
  const top = ruler ? RULER_BAND : TIME_BAND;
  // Where the handles cross the time band: each line, plus Instrument's top
  // caliper jaw, which reaches 12px into the loop. Time labels step past them.
  const handles: Span[] = [];
  for (const [x, side] of [
    [tx(loopStartSec), 1],
    [tx(loopEndSec), -1],
  ] as const) {
    handles.push([x - 1, x + 1]);
    if (theme.handle === "caliper")
      handles.push(side > 0 ? [x, x + 12] : [x - 12, x]);
  }
  const band = { w, h, top, origin, visible, theme, handles };
  if (ruler) drawRuler(ctx, band, buffer.sampleRate);
  else drawTimeGrid(ctx, band);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const bandTop = top + (ch * (h - top)) / buffer.numberOfChannels;
    const height = (h - top) / buffer.numberOfChannels;
    const mid = bandTop + height / 2;
    const data = buffer.getChannelData(ch);
    const perPixel = (visible * buffer.sampleRate) / w;
    // "fill" draws one column per pixel; "bars" one 2px bar per 3px.
    const col = theme.style === "bars" ? 3 : 1;
    ctx.strokeStyle = ctx.fillStyle = theme.channels[ch === 0 ? 0 : 1];
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < w; x += col) {
      const first = Math.max(
        0,
        Math.floor((origin + (x / w) * visible) * buffer.sampleRate),
      );
      const last = Math.min(
        buffer.length,
        Math.max(
          first + 1,
          Math.ceil((origin + ((x + col) / w) * visible) * buffer.sampleRate),
        ),
      );
      const { min, max } = peakRange(
        cache[ch],
        data,
        first,
        last,
        perPixel * col,
      );
      if (min > max) continue;
      const y = mid - max * height * 0.42;
      const bottom = mid - min * height * 0.42 + 0.5;
      if (col > 1) ctx.fillRect(x, y, col - 1, Math.max(1, bottom - y));
      else {
        ctx.moveTo(x, y);
        ctx.lineTo(x, bottom);
      }
    }
    ctx.stroke();
  }
  const a = tx(loopStartSec),
    b = tx(loopEndSec);
  ctx.fillStyle = theme.outsideLoop;
  ctx.fillRect(0, top, Math.max(0, a), h - top);
  ctx.fillRect(Math.max(0, b), top, w - Math.max(0, b), h - top);
  if (slices?.length) drawSlices(ctx, { slices, activeSlice, tx, top, h, w, a, b, theme });
  // Each handle is a full-height line plus a theme-chosen marker just below
  // the time band, opening into the loop (In to the right, Out to the left):
  // "tab" is a labelled block, "flag" a pennant with its label beside it,
  // "caliper" jaws at the top and bottom edges with the label beside the top
  // jaw. A handle scrolled out of view is not drawn, rather than pinned.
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
    const labelW = ctx.measureText(label).width;
    if (theme.handle === "tab") {
      const tabW = labelW + 12;
      const tabX = Math.max(0, Math.min(w - tabW, side > 0 ? x : x - tabW));
      ctx.fillStyle = color;
      ctx.fillRect(tabX, top, tabW, 16);
      tabs.push({ handle, x: tabX, y: top, w: tabW, h: 16 });
      ctx.fillStyle = theme.loopInk;
      ctx.fillText(label, tabX + 6, top + 12);
      continue;
    }
    ctx.fillStyle = color;
    let textX: number;
    if (theme.handle === "flag") {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + side * 14, top + 8);
      ctx.lineTo(x, top + 16);
      ctx.fill();
      textX = side > 0 ? x + 18 : x - 18 - labelW;
    } else {
      // Caliper jaws: an arm into the loop with a short tip, top and bottom.
      ctx.beginPath();
      ctx.moveTo(x, 1);
      ctx.lineTo(x + side * 12, 1);
      ctx.lineTo(x + side * 12, 8);
      ctx.moveTo(x, h - 1);
      ctx.lineTo(x + side * 12, h - 1);
      ctx.lineTo(x + side * 12, h - 8);
      ctx.stroke();
      textX = side > 0 ? x + 6 : x - 6 - labelW;
    }
    textX = Math.max(2, Math.min(w - labelW - 2, textX));
    ctx.fillText(label, textX, top + 12);
    // The marker and its label grab the handle, like a tab does.
    const left = Math.min(x, textX),
      right = Math.max(x, textX + labelW);
    tabs.push({ handle, x: left, y: top, w: right - left, h: 16 });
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
  /** Spans of the time band covered by loop handles. */
  handles: Span[];
}

/**
 * Plain time band: grid lines on round time steps at least 80 px apart, so
 * labels never collide however narrow the canvas is.
 */
function drawTimeGrid(
  ctx: CanvasRenderingContext2D,
  { w, h, origin, visible, theme, handles }: Band,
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
    const width = ctx.measureText(label).width;
    const lx = clearOf(x + 4, width, handles);
    if (lx + width > w) continue;
    ctx.fillStyle = theme.timeLabel;
    ctx.fillText(label, lx, 14);
  }
}

/**
 * Frame ruler: a band with major ticks labelled in seconds and, below that,
 * the frame number; minor ticks between; grid lines continue down through
 * the channels from each major tick.
 */
function drawRuler(
  ctx: CanvasRenderingContext2D,
  { w, h, top, origin, visible, theme, handles }: Band,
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
    const lx = clearOf(x + 4, width, handles);
    if (lx + width > w) continue;
    ctx.fillStyle = theme.timeLabel;
    ctx.fillText(seconds, lx, 13);
    ctx.font = `10px ${theme.font}`;
    ctx.globalAlpha = 0.75;
    ctx.fillText(frames, lx, 27);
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

function drawSlices(
  ctx: CanvasRenderingContext2D,
  {
    slices,
    activeSlice,
    tx,
    top,
    h,
    w,
    a,
    b,
    theme,
  }: {
    slices: readonly { startSec: number; endSec: number }[];
    activeSlice?: number | null;
    tx: (t: number) => number;
    top: number;
    h: number;
    w: number;
    a: number;
    b: number;
    theme: WaveformTheme;
  },
) {
  ctx.save();
  if (activeSlice != null && slices[activeSlice]) {
    const sx0 = Math.max(0, tx(slices[activeSlice].startSec));
    const sx1 = Math.min(w, tx(slices[activeSlice].endSec));
    if (sx1 > sx0) {
      ctx.fillStyle = theme.loopIn;
      ctx.globalAlpha = 0.14;
      ctx.fillRect(sx0, top, sx1 - sx0, h - top);
    }
  }
  ctx.strokeStyle = theme.loopIn;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  for (let i = 1; i < slices.length; i++) {
    const sx = Math.round(tx(slices[i].startSec)) + 0.5;
    if (sx <= 0 || sx >= w) continue;
    ctx.moveTo(sx, top);
    ctx.lineTo(sx, h);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `600 10px ${theme.font}`;
  ctx.fillStyle = theme.loopIn;
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < slices.length; i++) {
    const sx0 = tx(slices[i].startSec);
    const sx1 = tx(slices[i].endSec);
    if (sx1 - sx0 < 24) continue;
    const label = String(i + 1);
    const lw = ctx.measureText(label).width;
    const lx = i === 0 ? Math.max(sx0 + 4, a + 38) : sx0 + 4;
    if (lx + lw > Math.min(sx1 - 3, b - 38) || lx < 2 || lx + lw > w - 2)
      continue;
    ctx.fillText(label, lx, top + 12);
  }
  ctx.restore();
}

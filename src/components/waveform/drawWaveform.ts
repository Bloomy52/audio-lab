import type { Envelope } from "./envelope";
import type { WaveformTheme } from "./theme";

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
  }: WaveformView,
) {
  const tx = (t: number) => ((t - origin) / visible) * w;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, w, h);
  // Grid lines on round time steps, at least 80 px apart, so labels never
  // collide however narrow the canvas is.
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
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const top = 24 + (ch * (h - 24)) / buffer.numberOfChannels;
    const height = (h - 24) / buffer.numberOfChannels;
    const mid = top + height / 2;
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
    ctx.fillStyle = theme.channelLabel;
    ctx.fillText(
      buffer.numberOfChannels === 1 ? "Mono" : `Channel ${ch + 1}`,
      8,
      top + 12,
    );
  }
  const a = tx(loopStartSec),
    b = tx(loopEndSec);
  ctx.fillStyle = theme.outsideLoop;
  ctx.fillRect(0, 24, Math.max(0, a), h);
  ctx.fillRect(Math.max(0, b), 24, w - Math.max(0, b), h);
  for (const [x, color, label] of [
    [a, theme.loopIn, "IN"],
    [b, theme.loopOut, "OUT"],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(x - 8, 20, 16, 18);
    ctx.fillText(label, Math.max(0, Math.min(w - 25, x + 5)), h - 8);
  }
  ctx.strokeStyle = theme.playhead;
  const pos = tx(currentTimeSec);
  ctx.beginPath();
  ctx.moveTo(pos, 0);
  ctx.lineTo(pos, h);
  ctx.stroke();
}

/** The smallest 1/2/5 × 10^n step (seconds) that keeps grid lines `minPx` apart. */
export function gridStep(visibleSec: number, widthPx: number, minPx: number) {
  const raw = (visibleSec * minPx) / Math.max(1, widthPx);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) if (m * magnitude >= raw) return m * magnitude;
  return 10 * magnitude;
}

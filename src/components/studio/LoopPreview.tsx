import { useEffect, useId, useRef, useState } from "react";
import { useTheme } from "../../hooks/useTheme";
import { bufferEnvelopes, peakRange } from "../waveform/envelope";
import { joinStep, joinWindow, stepDb, largestNearbyStep } from "./loopJoin";

const PASSES = 3;
const JOIN_MS = 12;

interface Palette {
  background: string;
  passAlt: string;
  grid: string;
  label: string;
  channels: [string, string];
  join: string;
  joinInk: string;
  font: string;
}

function readPalette(el: Element): Palette {
  const style = getComputedStyle(el);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    background: token("--color-wave-bg"),
    passAlt: token("--color-pass-alt"),
    grid: token("--color-wave-grid"),
    label: token("--color-wave-label"),
    channels: [token("--color-wave-1"), token("--color-wave-2")],
    join: token("--color-join"),
    joinInk: token("--color-join-ink"),
    font: token("--font-ui"),
  };
}

/** Sizes a canvas to its CSS box at device resolution; returns the context. */
function prepare(el: HTMLCanvasElement) {
  const { width: w, height: h } = el.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  el.width = Math.round(w * dpr);
  el.height = Math.round(h * dpr);
  const ctx = el.getContext("2d");
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx ? { ctx, w, h } : null;
}

function joinLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  h: number,
  color: string,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, h);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
}

/** The loop drawn PASSES times back to back, with each join marked. */
function drawPasses(
  el: HTMLCanvasElement,
  buffer: AudioBuffer,
  start: number,
  end: number,
) {
  const prepared = prepare(el);
  if (!prepared) return;
  const { ctx, w, h } = prepared;
  const p = readPalette(el);
  const labelH = 20;
  const loop = end - start;
  const passW = w / PASSES;
  ctx.fillStyle = p.background;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = p.passAlt;
  for (let pass = 1; pass < PASSES; pass += 2)
    ctx.fillRect(pass * passW, 0, passW, h);
  const levels = bufferEnvelopes(buffer);
  const channels = buffer.numberOfChannels;
  const framesPerPx = (loop * PASSES) / w;
  for (let ch = 0; ch < channels; ch++) {
    const band = (h - labelH) / channels;
    const mid = labelH + ch * band + band / 2;
    const data = buffer.getChannelData(ch);
    ctx.fillStyle = p.channels[ch === 0 ? 0 : 1];
    for (let x = 0; x < w; x++) {
      const pos = (x / w) * loop * PASSES;
      const inLoop = pos % loop;
      const first = start + Math.floor(inLoop);
      const last = Math.min(end, start + Math.ceil(inLoop + framesPerPx));
      const { min, max } = peakRange(
        levels[ch],
        data,
        first,
        Math.max(first + 1, last),
        framesPerPx,
      );
      if (min <= max)
        ctx.fillRect(
          x,
          mid - max * band * 0.44,
          1,
          Math.max(1, (max - min) * band * 0.44),
        );
    }
  }
  ctx.font = `11px ${p.font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (passW >= 70)
    for (let pass = 0; pass < PASSES; pass++) {
      ctx.fillStyle = p.label;
      ctx.fillText(`Pass ${pass + 1}`, pass * passW + passW / 2, labelH / 2);
    }
  for (let k = 1; k < PASSES; k++) {
    const x = Math.round(k * passW) + 0.5;
    joinLine(ctx, x, labelH, h, p.join);
    ctx.fillStyle = p.join;
    ctx.beginPath();
    ctx.roundRect(x - 18, 2, 36, 16, 8);
    ctx.fill();
    ctx.fillStyle = p.joinInk;
    ctx.font = `600 10px ${p.font}`;
    ctx.fillText("Join", x, 10);
    ctx.font = `11px ${p.font}`;
  }
  ctx.textAlign = "start";
}

/** JOIN_MS either side of the join, sample by sample, scaled to fit. */
function drawJoin(
  el: HTMLCanvasElement,
  buffer: AudioBuffer,
  start: number,
  end: number,
) {
  const prepared = prepare(el);
  if (!prepared) return;
  const { ctx, w, h } = prepared;
  const p = readPalette(el);
  const frames = Math.round((JOIN_MS / 1000) * buffer.sampleRate);
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, ch) =>
    buffer.getChannelData(ch),
  );
  const { before, after } = joinWindow(channels, start, end, frames);
  const span = before[0]?.length ?? 0;
  ctx.fillStyle = p.background;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = p.passAlt;
  ctx.fillRect(w / 2, 0, w / 2, h);
  if (!span) return;
  let peak = 0.05;
  for (const side of [before, after])
    for (const d of side) for (const v of d) peak = Math.max(peak, Math.abs(v));
  const mid = h / 2 + 6;
  const scale = (h / 2 - 22) / peak;
  const px = w / 2 / span;
  ctx.strokeStyle = p.grid;
  ctx.beginPath();
  ctx.moveTo(0, mid + 0.5);
  ctx.lineTo(w, mid + 0.5);
  ctx.stroke();
  channels.forEach((_, ch) => {
    ctx.strokeStyle = p.channels[ch === 0 ? 0 : 1];
    ctx.lineWidth = ch === 0 ? 1.75 : 1.25;
    ctx.beginPath();
    const points = [...before[ch], ...after[ch]];
    points.forEach((v, i) => {
      const x = (i + 0.5) * px;
      const y = mid - v * scale;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  });
  ctx.lineWidth = 1;
  joinLine(ctx, Math.round(w / 2) + 0.5, 0, h, p.join);
  ctx.font = `11px ${p.font}`;
  ctx.fillStyle = p.label;
  ctx.textBaseline = "top";
  ctx.fillText("End of loop", 8, 6);
  const right = "Start of loop";
  ctx.fillText(right, w - 8 - ctx.measureText(right).width, 6);
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`±${JOIN_MS} ms, scaled to ±${peak.toFixed(2)}`, 8, h - 6);
}

/**
 * The loop as it will repeat, and its join up close. Shows the loop exactly
 * as marked; the export's optional overlap crossfade is not applied here.
 */
export function LoopPreview({
  buffer,
  start,
  end,
}: {
  buffer: AudioBuffer;
  /** Loop bounds in frames; `end` is exclusive. */
  start: number;
  end: number;
}) {
  const passes = useRef<HTMLCanvasElement>(null);
  const join = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const [size, setSize] = useState(0);
  const headingId = useId();

  useEffect(() => {
    const els = [passes.current, join.current].filter(
      Boolean,
    ) as HTMLCanvasElement[];
    const observer = new ResizeObserver(() => setSize((n) => n + 1));
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (end - start < 2) return;
    if (passes.current) drawPasses(passes.current, buffer, start, end);
    if (join.current) drawJoin(join.current, buffer, start, end);
  }, [buffer, start, end, theme, size]);

  const channels = Array.from({ length: buffer.numberOfChannels }, (_, ch) =>
    buffer.getChannelData(ch),
  );
  const frames = Math.round((JOIN_MS / 1000) * buffer.sampleRate);
  const step = stepDb(joinStep(channels, start, end));
  const nearby = stepDb(largestNearbyStep(channels, start, end, frames));
  const format = (db: number) =>
    `${db <= -96 ? "below −96" : Math.round(db).toString().replace("-", "−")} dBFS`;

  return (
    <section className="loop-preview" aria-labelledby={headingId}>
      <div className="loop-preview-head">
        <h3 id={headingId}>Loop preview</h3>
        <p className="hint">
          The loop as marked, played three times. The export crossfade is not
          applied here.
        </p>
      </div>
      <div className="loop-preview-views">
        <canvas
          ref={passes}
          className="loop-passes"
          role="img"
          aria-label="The loop drawn three times in a row, with each join marked"
        />
        <canvas
          ref={join}
          className="loop-join"
          role="img"
          aria-label={`The ${JOIN_MS} ms before the end of the loop and after its start, magnified`}
        />
      </div>
      <dl className="join-stats">
        <div>
          <dt>Step at the join</dt>
          <dd data-step-db={Math.round(step)}>{format(step)}</dd>
        </div>
        <div>
          <dt>Largest step nearby</dt>
          <dd>{format(nearby)}</dd>
        </div>
      </dl>
    </section>
  );
}

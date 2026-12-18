import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { StudioPlayback } from "../../hooks/useStudioPlayer";
import { useTheme } from "../../hooks/useTheme";
import {
  analyzeRegion,
  formatSignalDb,
  formatSigned,
  risingTriggerIndex,
} from "./signalStats";

const SCOPE_WINDOW = 512;

interface ScopePalette {
  background: string;
  grid: string;
  label: string;
  trace: string;
  accent: string;
  font: string;
}

function readPalette(el: Element): ScopePalette {
  const style = getComputedStyle(el);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    background: token("--color-wave-bg"),
    grid: token("--color-wave-grid"),
    label: token("--color-wave-label"),
    trace: token("--color-wave-1"),
    accent: token("--color-accent"),
    font: token("--font-ui"),
  };
}

function prepareCanvas(el: HTMLCanvasElement) {
  const { width: w, height: h } = el.getBoundingClientRect();
  if (w <= 0 || h <= 0) return null;
  const dpr = window.devicePixelRatio || 1;
  el.width = Math.round(w * dpr);
  el.height = Math.round(h * dpr);
  const ctx = el.getContext("2d");
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx ? { ctx, w, h } : null;
}

function drawScope(
  el: HTMLCanvasElement,
  samples: Float32Array,
  triggered: boolean,
  caption: string,
) {
  const prepared = prepareCanvas(el);
  if (!prepared) return;
  const { ctx, w, h } = prepared;
  const p = readPalette(el);
  ctx.fillStyle = p.background;
  ctx.fillRect(0, 0, w, h);

  const mid = h / 2;
  const amp = h * 0.4;
  ctx.strokeStyle = p.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const y of [mid - amp, mid, mid + amp]) {
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(w, Math.round(y) + 0.5);
  }
  for (let k = 1; k < 4; k++) {
    const x = Math.round((w * k) / 4) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  ctx.stroke();

  if (samples.length > 1) {
    const count = Math.min(SCOPE_WINDOW, samples.length);
    const offset = triggered ? risingTriggerIndex(samples, count) : 0;
    ctx.strokeStyle = p.trace;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const x = (i / Math.max(1, count - 1)) * w;
      const y = mid - Math.max(-1.2, Math.min(1.2, samples[offset + i])) * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.font = `10.5px ${p.font}`;
  ctx.fillStyle = p.label;
  ctx.fillText(caption, 8, 14);
}

function drawSpectrum(
  el: HTMLCanvasElement,
  bins: Float32Array | null,
  sampleRate: number,
  playing: boolean,
) {
  const prepared = prepareCanvas(el);
  if (!prepared) return;
  const { ctx, w, h } = prepared;
  const p = readPalette(el);
  ctx.fillStyle = p.background;
  ctx.fillRect(0, 0, w, h);

  const nyquist = Math.max(2000, sampleRate / 2);
  const minHz = 20;
  const logMin = Math.log10(minHz);
  const logSpan = Math.log10(nyquist) - logMin;
  const hzToX = (hz: number) =>
    ((Math.log10(Math.max(minHz, hz)) - logMin) / logSpan) * w;

  ctx.strokeStyle = p.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const frac of [0.25, 0.5, 0.75]) {
    const y = Math.round(h * frac) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  const markers: Array<[number, string]> = [
    [100, "100 Hz"],
    [1000, "1 kHz"],
    [10000, "10 kHz"],
  ];
  for (const [hz] of markers) {
    if (hz >= nyquist) continue;
    const x = Math.round(hzToX(hz)) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  ctx.stroke();

  if (playing && bins && bins.length > 0) {
    const minDb = -90;
    const maxDb = 0;
    ctx.fillStyle = p.accent;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x < w; x++) {
      const hz = 10 ** (logMin + (x / Math.max(1, w - 1)) * logSpan);
      const bin = Math.min(
        bins.length - 1,
        Math.max(1, Math.round((hz / nyquist) * (bins.length - 1))),
      );
      const norm = Math.max(0, Math.min(1, (bins[bin] - minDb) / (maxDb - minDb)));
      ctx.lineTo(x, h - norm * (h - 14));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const hz = 10 ** (logMin + (x / Math.max(1, w - 1)) * logSpan);
      const bin = Math.min(
        bins.length - 1,
        Math.max(1, Math.round((hz / nyquist) * (bins.length - 1))),
      );
      const norm = Math.max(0, Math.min(1, (bins[bin] - minDb) / (maxDb - minDb)));
      const y = h - norm * (h - 14);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.font = `10.5px ${p.font}`;
  ctx.fillStyle = p.label;
  ctx.fillText(playing ? "Spectrum (dBFS)" : "Play audio for live FFT", 8, 14);
  for (const [hz, label] of markers) {
    if (hz >= nyquist) continue;
    ctx.fillText(label, hzToX(hz) + 4, h - 5);
  }
}

/**
 * Calibrated instrument inspection panel: triggered oscilloscope, log-frequency
 * spectrum, hover cursor readout, fixed-length loop lock, and Peak/RMS/DC stats.
 */
export function SignalScope({
  buffer,
  playback,
  start,
  end,
  hoverFrame,
  lockLength,
  onToggleLockLength,
}: {
  buffer: AudioBuffer;
  playback: StudioPlayback;
  start: number;
  end: number;
  hoverFrame: number | null;
  lockLength: boolean;
  onToggleLockLength: () => void;
}) {
  const scopeCanvas = useRef<HTMLCanvasElement>(null);
  const specCanvas = useRef<HTMLCanvasElement>(null);
  const headingId = useId();
  const theme = useTheme();
  const [size, setSize] = useState(0);
  const { player, playing } = playback;

  const channels = useMemo(
    () =>
      Array.from({ length: buffer.numberOfChannels }, (_, ch) =>
        buffer.getChannelData(ch),
      ),
    [buffer],
  );
  const stats = useMemo(
    () => analyzeRegion(channels, start, end, buffer.sampleRate),
    [channels, start, end, buffer.sampleRate],
  );

  useEffect(() => {
    const els = [scopeCanvas.current, specCanvas.current].filter(
      Boolean,
    ) as HTMLCanvasElement[];
    const obs = new ResizeObserver(() => setSize((n) => n + 1));
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const scopeEl = scopeCanvas.current;
    const specEl = specCanvas.current;
    const p = player.current;
    if (!scopeEl || !specEl) return;

    if (!playing || !p) {
      const ch0 = channels[0];
      const windowEnd = Math.min(ch0.length, start + SCOPE_WINDOW);
      drawScope(
        scopeEl,
        ch0.subarray(start, windowEnd),
        false,
        `Scope · loop start (${SCOPE_WINDOW} samples)`,
      );
      drawSpectrum(specEl, null, buffer.sampleRate, false);
      return;
    }

    p.enableMetering();
    let frame = 0;
    const tick = () => {
      drawScope(scopeEl, p.getWaveformScope(), true, "Live scope (triggered)");
      const { bins, sampleRate } = p.getSpectrum();
      drawSpectrum(specEl, bins, sampleRate, true);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, player, channels, start, buffer.sampleRate, theme, size]);

  const cursorText =
    hoverFrame !== null && channels[0] && hoverFrame < channels[0].length
      ? `#${hoverFrame.toLocaleString()} (${(hoverFrame / buffer.sampleRate).toFixed(4)} s) · ${formatSigned(channels[0][hoverFrame])}`
      : "Hover waveform";

  return (
    <section className="signal-scope" aria-labelledby={headingId}>
      <div className="signal-scope-head">
        <div className="signal-scope-title">
          <h3 id={headingId}>Signal scope</h3>
          <p className="hint">
            Triggered oscilloscope, live spectrum, and loop signal metrics.
          </p>
        </div>
        <button
          type="button"
          aria-pressed={lockLength}
          onClick={onToggleLockLength}
        >
          Lock loop length
        </button>
      </div>
      <div className="signal-scope-views">
        <canvas
          ref={scopeCanvas}
          className="scope-trace"
          role="img"
          aria-label="Oscilloscope waveform trace"
        />
        <canvas
          ref={specCanvas}
          className="scope-spectrum"
          role="img"
          aria-label="Frequency spectrum analyzer"
        />
      </div>
      <dl className="signal-stats">
        <div>
          <dt>Peak</dt>
          <dd>{formatSignalDb(stats.peakDb)}</dd>
        </div>
        <div>
          <dt>RMS</dt>
          <dd>{formatSignalDb(stats.rmsDb)}</dd>
        </div>
        <div>
          <dt>Crest</dt>
          <dd>{stats.crestDb.toFixed(1)} dB</dd>
        </div>
        <div>
          <dt>DC offset</dt>
          <dd>{formatSigned(stats.dcOffset)}</dd>
        </div>
        <div>
          <dt>Rate / BPM</dt>
          <dd>{stats.periodLabel}</dd>
        </div>
        <div className="signal-cursor">
          <dt>Cursor</dt>
          <dd>{cursorText}</dd>
        </div>
      </dl>
    </section>
  );
}

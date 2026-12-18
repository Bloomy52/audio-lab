import { useEffect, useId, useRef, useState } from "react";
import type { StudioPlayback } from "../../hooks/useStudioPlayer";
import { useTheme } from "../../hooks/useTheme";
import {
  formatCorrelation,
  formatPeakHold,
  type MonitorMode,
} from "./monitorRouting";
import { FLOOR_DB, toDb } from "./meter";

const CORR_W = 96;
const CORR_H = 12;

function drawCorrelation(
  el: HTMLCanvasElement,
  corr: number | null,
  stereo: boolean,
) {
  const dpr = window.devicePixelRatio || 1;
  el.width = Math.round(CORR_W * dpr);
  el.height = Math.round(CORR_H * dpr);
  const ctx = el.getContext("2d");
  if (!ctx) return;
  const style = getComputedStyle(el);
  const token = (name: string) => style.getPropertyValue(name).trim();
  const off = token("--color-meter-off");
  const low = token("--color-meter-low");
  const mid = token("--color-meter-mid");
  const high = token("--color-meter-high");
  const line = token("--color-line-strong");

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, CORR_W, CORR_H);
  ctx.fillStyle = off;
  ctx.fillRect(0, 2, CORR_W, CORR_H - 4);

  const center = CORR_W / 2;
  ctx.fillStyle = line;
  ctx.fillRect(center - 0.5, 0, 1, CORR_H);

  if (stereo && corr !== null) {
    const x = center + corr * (center - 3);
    ctx.fillStyle = corr < 0 ? high : corr < 0.35 ? mid : low;
    const left = Math.min(center, x);
    const width = Math.max(3, Math.abs(x - center));
    ctx.fillRect(left, 2, width, CORR_H - 4);
  }
}

/**
 * Mixing-console monitor section: Mono/L/R/Dim/Mute playback routing, held
 * peak dB with clickable CLIP latch, and live stereo phase correlation.
 */
export function ConsoleMonitor({
  playback,
  channels,
}: {
  playback: StudioPlayback;
  channels: number;
}) {
  const headingId = useId();
  const corrCanvas = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const { player, playing, dim, changeDim, muted, changeMuted, monitorMode, changeMonitorMode } =
    playback;
  const [peakHoldDb, setPeakHoldDb] = useState(FLOOR_DB);
  const [clipped, setClipped] = useState(false);
  const [correlation, setCorrelation] = useState<number | null>(null);
  const stereo = channels > 1;

  useEffect(() => {
    setPeakHoldDb(FLOOR_DB);
    setClipped(false);
    setCorrelation(null);
  }, [channels]);

  useEffect(() => {
    const el = corrCanvas.current;
    const p = player.current;
    if (!el) return;
    if (!playing || !p) {
      drawCorrelation(el, null, stereo);
      setCorrelation(null);
      return;
    }
    p.enableMetering();
    let frame = 0;
    const tick = () => {
      const levels = p.getLevels();
      const maxLinear = levels.length ? Math.max(...levels) : 0;
      const db = toDb(maxLinear);
      setPeakHoldDb((prev) => Math.max(prev, db));
      if (maxLinear >= 0.999) setClipped(true);
      const corr = stereo ? p.getCorrelation() : null;
      setCorrelation(corr);
      drawCorrelation(el, corr, stereo);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, player, stereo, theme]);

  const toggleMode = (mode: Exclude<MonitorMode, "stereo">) =>
    changeMonitorMode(monitorMode === mode ? "stereo" : mode);

  return (
    <section className="console-monitor" aria-labelledby={headingId}>
      <h3 id={headingId} className="console-monitor-label">
        Monitor
      </h3>
      <div
        className="console-routing"
        role="group"
        aria-label="Monitor routing"
      >
        <button
          type="button"
          disabled={!stereo}
          aria-pressed={monitorMode === "mono"}
          title="Sum left and right channels to mono (playback only)"
          onClick={() => toggleMode("mono")}
        >
          Mono
        </button>
        <button
          type="button"
          disabled={!stereo}
          aria-pressed={monitorMode === "left"}
          title="Solo left channel to both monitors (playback only)"
          onClick={() => toggleMode("left")}
        >
          Solo L
        </button>
        <button
          type="button"
          disabled={!stereo}
          aria-pressed={monitorMode === "right"}
          title="Solo right channel to both monitors (playback only)"
          onClick={() => toggleMode("right")}
        >
          Solo R
        </button>
        <button
          type="button"
          aria-pressed={dim}
          title="Attenuate monitor output by 15 dB (playback only)"
          onClick={() => changeDim(!dim)}
        >
          Dim −15 dB
        </button>
        <button
          type="button"
          aria-pressed={muted}
          title="Mute monitor output while meters stay active"
          onClick={() => changeMuted(!muted)}
        >
          Mute
        </button>
      </div>
      <div className="console-meters">
        <div className="console-stat">
          <span className="console-stat-label">Peak hold</span>
          <strong className="console-peak-value" data-peak-hold>
            {formatPeakHold(peakHoldDb)}
          </strong>
        </div>
        <button
          type="button"
          className="clip-latch"
          data-clipped={clipped ? "true" : undefined}
          title="Click to reset held peak and clip indicator"
          onClick={() => {
            setPeakHoldDb(FLOOR_DB);
            setClipped(false);
          }}
        >
          CLIP
        </button>
        <div className="console-stat">
          <span className="console-stat-label">Phase</span>
          <canvas
            ref={corrCanvas}
            className="corr-meter"
            role="img"
            aria-label={
              stereo
                ? `Stereo phase correlation ${formatCorrelation(correlation)}`
                : "Stereo phase correlation unavailable for mono audio"
            }
            style={{ width: CORR_W, height: CORR_H }}
          />
          <strong className="corr-value">
            {stereo ? formatCorrelation(correlation) : "Mono"}
          </strong>
        </div>
      </div>
    </section>
  );
}

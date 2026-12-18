import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { useTheme } from "../../hooks/useTheme";
import { useToolEnabled } from "../../hooks/useTools";
import { drawWaveform, type HandleTab } from "./drawWaveform";
import { bufferEnvelopes } from "./envelope";
import { readWaveformTheme } from "./theme";
import { ZoomControls } from "./ZoomControls";
interface Props {
  audioBuffer: AudioBuffer | null;
  currentTimeSec: number;
  loopStartSec: number;
  loopEndSec: number;
  slices?: readonly { startSec: number; endSec: number }[];
  activeSlice?: number | null;
  lockLength?: boolean;
  onHoverFrame?: (frame: number | null) => void;
  onLoopChange: (a: number, b: number) => void;
  onSeek: (time: number) => void;
}
export function WaveformVisualizer({
  audioBuffer: buffer,
  currentTimeSec,
  loopStartSec,
  loopEndSec,
  slices,
  activeSlice,
  lockLength = false,
  onHoverFrame,
  onLoopChange,
  onSeek,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tabs = useRef<HandleTab[]>([]);
  const [viewport, setViewport] = useState({ width: 800, height: 240, dpr: 1 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState(0);
  // Redraw when the theme changes, and again once a theme's font has loaded,
  // since canvas text drawn before then uses a fallback face.
  const theme = useTheme();
  const ruler = useToolEnabled("frameRuler");
  const [fontsLoaded, setFontsLoaded] = useState(0);
  useEffect(() => {
    const bump = () => setFontsLoaded((n) => n + 1);
    document.fonts.addEventListener("loadingdone", bump);
    return () => document.fonts.removeEventListener("loadingdone", bump);
  }, []);
  const drag = useRef<{
    pointer: number;
    mode: "start" | "end" | "region" | "seek";
    x: number;
    start: number;
    end: number;
  } | null>(null);
  const cache = useMemo(
    () => (buffer ? bufferEnvelopes(buffer) : []),
    [buffer],
  );
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const measure = () => {
      // Measure the content box: a theme may draw a border (the Sampler
      // bezel) around the canvas, and the bitmap only fills the inside.
      const r = el.getBoundingClientRect();
      const width = r.width - (el.offsetWidth - el.clientWidth);
      const height = r.height - (el.offsetHeight - el.clientHeight);
      if (width > 0)
        setViewport({
          width,
          height,
          dpr: window.devicePixelRatio || 1,
        });
    };
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      obs.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const duration = buffer?.duration ?? 1;
  const visible = duration / zoom;
  const origin = pan * (duration - visible);
  const xTime = (x: number) =>
    Math.max(
      0,
      Math.min(
        duration,
        origin +
          (Math.max(0, Math.min(viewport.width, x)) / viewport.width) * visible,
      ),
    );
  const tx = (t: number) => ((t - origin) / visible) * viewport.width;
  useEffect(() => {
    const el = canvas.current;
    if (!el || !buffer) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const { width, height, dpr } = viewport;
    const pw = Math.round(width * dpr),
      ph = Math.round(height * dpr);
    if (el.width !== pw || el.height !== ph) {
      el.width = pw;
      el.height = ph;
    }
    const palette = readWaveformTheme(el);
    tabs.current = drawWaveform(ctx, {
      buffer,
      cache,
      width,
      height,
      dpr,
      origin,
      visible,
      currentTimeSec,
      loopStartSec,
      loopEndSec,
      theme: palette,
      ruler,
      slices,
      activeSlice,
    });
    el.dataset.handles = palette.handle;
  }, [
    theme,
    ruler,
    slices,
    activeSlice,
    fontsLoaded,
    buffer,
    cache,
    viewport,
    zoom,
    pan,
    currentTimeSec,
    loopStartSec,
    loopEndSec,
  ]);
  return (
    <div className="waveform">
      <canvas
        ref={canvas}
        role="img"
        data-frame-ruler={ruler ? "on" : "off"}
        aria-label={`Audio waveform for all ${buffer?.numberOfChannels ?? 0} channels. Loop ${loopStartSec.toFixed(6)} to ${loopEndSec.toFixed(6)} seconds. Edit exact bounds using the loop start and end frame inputs.`}
        style={{ touchAction: "none" }}
        onPointerDown={(e) => {
          if (!buffer || e.button !== 0) return;
          const x = pointerX(e);
          const y =
            e.clientY -
            e.currentTarget.getBoundingClientRect().top -
            e.currentTarget.clientTop;
          const a = tx(loopStartSec),
            b = tx(loopEndSec);
          const tolerance = e.pointerType === "touch" ? 24 : 12;
          const tab = tabs.current.find(
            (t) => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h,
          );
          let mode: "start" | "end" | "region" | "seek" = "seek";
          if (tab) mode = tab.handle;
          else if (Math.min(Math.abs(x - a), Math.abs(x - b)) <= tolerance)
            mode = Math.abs(x - a) <= Math.abs(x - b) ? "start" : "end";
          else if (e.shiftKey && x > a && x < b) mode = "region";
          drag.current = {
            pointer: e.pointerId,
            mode,
            x,
            start: loopStartSec,
            end: loopEndSec,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          if (mode === "seek") onSeek(xTime(x));
        }}
        onPointerMove={(e) => {
          if (!buffer) return;
          const x = pointerX(e);
          const t = xTime(x);
          if (onHoverFrame) {
            const frame = Math.max(
              0,
              Math.min(buffer.length - 1, Math.round(t * buffer.sampleRate)),
            );
            onHoverFrame(frame);
          }
          if (drag.current?.pointer !== e.pointerId) return;
          const d = drag.current;
          const frame = 1 / buffer.sampleRate;
          if (d.mode === "start") {
            if (lockLength) {
              const len = d.end - d.start;
              const a = Math.max(0, Math.min(duration - len, t));
              onLoopChange(a, a + len);
            } else {
              onLoopChange(
                Math.max(0, Math.min(loopEndSec - frame, t)),
                loopEndSec,
              );
            }
          }
          if (d.mode === "end") {
            if (lockLength) {
              const len = d.end - d.start;
              const b = Math.min(duration, Math.max(len, t));
              onLoopChange(b - len, b);
            } else {
              onLoopChange(
                loopStartSec,
                Math.min(duration, Math.max(loopStartSec + frame, t)),
              );
            }
          }
          if (d.mode === "seek") onSeek(t);
          if (d.mode === "region") {
            const len = d.end - d.start;
            const delta = ((x - d.x) / viewport.width) * visible;
            const a = Math.max(0, Math.min(duration - len, d.start + delta));
            onLoopChange(a, a + len);
          }
        }}
        onPointerLeave={() => onHoverFrame?.(null)}
        onPointerUp={(e) => {
          drag.current = null;
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      />
      <div className="wave-tools">
        <ZoomControls
          zoom={zoom}
          maxZoom={Math.max(32, ((buffer?.length ?? 1) / viewport.width) * 8)}
          pan={pan}
          onZoomChange={setZoom}
          onPanChange={setPan}
        />
        <p className="hint">
          Drag the IN and OUT handles to set the loop. Click to seek; Shift-drag
          moves the whole loop.
        </p>
      </div>
    </div>
  );
}

/** Pointer x within the canvas's content box, excluding any theme border. */
function pointerX(e: PointerEvent<HTMLCanvasElement>) {
  const el = e.currentTarget;
  return e.clientX - el.getBoundingClientRect().left - el.clientLeft;
}

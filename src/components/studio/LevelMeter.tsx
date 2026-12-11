import { useEffect, useRef } from "react";
import type { StudioPlayback } from "../../hooks/useStudioPlayer";
import { useTheme } from "../../hooks/useTheme";
import {
  FLOOR_DB,
  SEGMENTS,
  litSegments,
  silentChannel,
  step,
  toDb,
  zoneOf,
  type Channel,
} from "./meter";

const WIDTH = 150;
const ROW = 5;
const GAP = 3;

/**
 * Segmented peak meter for the source while it plays. Draws on its own
 * animation frame loop, which runs while playing and until the bars have
 * fallen back to silence after a pause, then stops.
 */
export function LevelMeter({
  playback,
  channels,
}: {
  playback: StudioPlayback;
  /** 1 for mono, 2 for stereo. */
  channels: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<Channel[]>([]);
  const { player, playing } = playback;
  const theme = useTheme();
  const rows = Math.max(1, Math.min(2, channels));
  const height = rows * ROW + (rows - 1) * GAP;

  useEffect(() => {
    const el = canvas.current;
    const p = player.current;
    if (!el || !p) return;
    if (playing) p.enableMetering();
    if (state.current.length !== rows)
      state.current = Array.from({ length: rows }, silentChannel);
    const dpr = window.devicePixelRatio || 1;
    el.width = Math.round(WIDTH * dpr);
    el.height = Math.round(height * dpr);
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const style = getComputedStyle(el);
    const color = (name: string) => style.getPropertyValue(name).trim();
    const colors = {
      low: color("--color-meter-low"),
      mid: color("--color-meter-mid"),
      high: color("--color-meter-high"),
      off: color("--color-meter-off"),
    };
    const segment = (WIDTH - (SEGMENTS - 1)) / SEGMENTS;
    let last = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const levels = playing ? p.getLevels() : [];
      state.current = state.current.map((c, i) =>
        step(c, toDb(levels[i] ?? 0), dt),
      );
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, WIDTH, height);
      state.current.forEach((c, row) => {
        const y = row * (ROW + GAP);
        const lit = litSegments(c.db);
        const peak = litSegments(c.peakDb) - 1;
        for (let i = 0; i < SEGMENTS; i++) {
          const on = i < lit || (i === peak && c.peakDb > FLOOR_DB);
          ctx.fillStyle = on ? colors[zoneOf(i)] : colors.off;
          ctx.fillRect(i * (segment + 1), y, segment, ROW);
        }
      });
      const top = Math.max(...state.current.map((c) => c.db));
      el.dataset.peakDb = String(Math.round(top));
      const settled = state.current.every(
        (c) => c.db <= FLOOR_DB && c.peakDb <= FLOOR_DB,
      );
      if (playing || !settled) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [playing, player, rows, height, theme]);

  return (
    <canvas
      ref={canvas}
      className="level-meter"
      role="img"
      aria-label={`Level meter, ${rows === 1 ? "mono" : "left and right channels"}`}
      title="Peak level before monitor volume: green to -12 dB, amber to -3 dB, then red"
      style={{ width: WIDTH, height }}
    />
  );
}

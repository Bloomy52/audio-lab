export const DIM_DB = -15;
export const DIM_GAIN = 10 ** (DIM_DB / 20);

export type MonitorMode = "stereo" | "mono" | "left" | "right";

/** Effective output gain for monitor volume, −15 dB Dim, and Mute. */
export function effectiveMonitorGain(
  volume: number,
  dim: boolean,
  muted: boolean,
): number {
  if (muted) return 0;
  const clamped = Math.max(0, Math.min(1, volume));
  return dim ? clamped * DIM_GAIN : clamped;
}

/**
 * Stereo phase correlation in `[-1, +1]`: `+1` is in-phase mono-compatible,
 * `0` is uncorrelated stereo, `−1` is inverted polarity. Returns `null` when
 * either channel is silent.
 */
export function phaseCorrelation(
  left: Float32Array,
  right: Float32Array,
): number | null {
  const n = Math.min(left.length, right.length);
  if (n < 1) return null;
  let sumLR = 0;
  let sumLL = 0;
  let sumRR = 0;
  for (let i = 0; i < n; i++) {
    const l = left[i];
    const r = right[i];
    sumLR += l * r;
    sumLL += l * l;
    sumRR += r * r;
  }
  const denom = Math.sqrt(sumLL * sumRR);
  if (denom < 1e-12) return null;
  return Math.max(-1, Math.min(1, sumLR / denom));
}

export function formatCorrelation(corr: number | null): string {
  if (corr === null) return "—";
  if (Math.abs(corr) < 0.005) return "0.00";
  return `${corr > 0 ? "+" : "−"}${Math.abs(corr).toFixed(2)}`;
}

export function formatPeakHold(db: number): string {
  if (!Number.isFinite(db) || db <= -48) return "−∞";
  const text = Math.abs(db) < 0.05 ? "0.0" : db.toFixed(1).replace("-", "−");
  return `${text} dB`;
}

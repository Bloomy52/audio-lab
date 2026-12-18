export const SLICE_COUNTS = [4, 8, 16] as const;
export type SliceCount = (typeof SLICE_COUNTS)[number];

export const MIN_SEMITONES = -12;
export const MAX_SEMITONES = 12;

export interface SliceRange {
  index: number;
  start: number;
  end: number;
}

/**
 * Splits `[start, end)` into up to `count` contiguous integer-frame slices.
 * Ranges shorter than `count` frames yield one 1-frame slice per frame.
 */
export function sliceBounds(
  start: number,
  end: number,
  count: number,
): SliceRange[] {
  const total = Math.max(0, Math.floor(end) - Math.floor(start));
  if (total < 1 || count < 1) return [];
  const n = Math.min(Math.floor(count), total);
  const base = Math.floor(start);
  const slices: SliceRange[] = [];
  for (let i = 0; i < n; i++) {
    const s = base + Math.round((i * total) / n);
    const e = base + Math.round(((i + 1) * total) / n);
    if (e > s) slices.push({ index: i, start: s, end: e });
  }
  return slices;
}

/** Playback rate multiplier for a shift in semitones (12-TET). */
export function semitoneRate(semitones: number): number {
  const clamped = Math.max(MIN_SEMITONES, Math.min(MAX_SEMITONES, semitones));
  return 2 ** (clamped / 12);
}

/** Human-readable semitone offset, e.g. `+3 st`, `−2 st`, or `0 st`. */
export function formatPitch(semitones: number): string {
  const rounded = Math.round(semitones);
  if (rounded === 0) return "0 st";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)} st`;
}

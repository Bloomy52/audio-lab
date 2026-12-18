/**
 * Level meter scale and ballistics. Levels are dBFS from -48 (silence floor)
 * to 0 (full scale), drawn as 24 segments of 2 dB: green, amber from -12 dB,
 * red from -3 dB. The bar rises at once and falls at RELEASE_DB_PER_SEC; the
 * peak marker holds for PEAK_HOLD_SEC, then falls at the same rate.
 */
export const FLOOR_DB = -48;
export const SEGMENTS = 24;
export const RELEASE_DB_PER_SEC = 24;
export const PEAK_HOLD_SEC = 1;

export type Zone = "low" | "mid" | "high";

/** Linear peak (0–1) to dBFS, clamped to the floor. */
export function toDb(level: number): number {
  return level > 0 ? Math.max(FLOOR_DB, 20 * Math.log10(level)) : FLOOR_DB;
}

/** How many segments a level lights: 0 at the floor, SEGMENTS at 0 dBFS. */
export function litSegments(db: number): number {
  const fraction = (Math.min(0, db) - FLOOR_DB) / -FLOOR_DB;
  return Math.round(fraction * SEGMENTS);
}

/** The colour zone of a segment, by the level at its top edge. */
export function zoneOf(segment: number): Zone {
  const top = FLOOR_DB + ((segment + 1) * -FLOOR_DB) / SEGMENTS;
  return top > -3 ? "high" : top > -12 ? "mid" : "low";
}

export interface Channel {
  /** The level shown by the bar, in dB. */
  db: number;
  /** The held peak, in dB, and how long it has been held. */
  peakDb: number;
  heldSec: number;
}

export const silentChannel = (): Channel => ({
  db: FLOOR_DB,
  peakDb: FLOOR_DB,
  heldSec: 0,
});

/** Advance one channel by `dtSec` given the newest measured level. */
export function step(
  prev: Channel,
  measuredDb: number,
  dtSec: number,
): Channel {
  const fall = RELEASE_DB_PER_SEC * dtSec;
  const db = Math.max(measuredDb, prev.db - fall, FLOOR_DB);
  if (db >= prev.peakDb) return { db, peakDb: db, heldSec: 0 };
  const heldSec = prev.heldSec + dtSec;
  const peakDb =
    heldSec < PEAK_HOLD_SEC ? prev.peakDb : Math.max(db, prev.peakDb - fall);
  return { db, peakDb, heldSec };
}

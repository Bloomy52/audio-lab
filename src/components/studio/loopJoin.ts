/**
 * The join of a loop: where playback runs from the last frame of the loop
 * (end - 1, since the end frame is exclusive) back to its first frame
 * (start). A large jump between those two samples is heard as a click.
 */

export const JOIN_FLOOR_DB = -96;

/** Samples just before the end and just after the start, per channel. */
export function joinWindow(
  channels: Float32Array[],
  start: number,
  end: number,
  frames: number,
): { before: Float32Array[]; after: Float32Array[] } {
  const span = Math.max(0, Math.min(frames, end - start));
  return {
    before: channels.map((d) => d.subarray(end - span, end)),
    after: channels.map((d) => d.subarray(start, start + span)),
  };
}

/** The largest jump across the join on any channel (0–2, linear). */
export function joinStep(
  channels: Float32Array[],
  start: number,
  end: number,
): number {
  if (end - start < 1) return 0;
  return Math.max(0, ...channels.map((d) => Math.abs(d[start] - d[end - 1])));
}

/**
 * The largest sample-to-sample change near the join, excluding the join
 * itself. A join whose step is no bigger than this moves the way the audio
 * already moves there; a step well above it is a jump, heard as a click.
 */
export function largestNearbyStep(
  channels: Float32Array[],
  start: number,
  end: number,
  frames: number,
): number {
  const { before, after } = joinWindow(channels, start, end, frames);
  let largest = 0;
  for (const side of [before, after])
    for (const d of side)
      for (let i = 1; i < d.length; i++)
        largest = Math.max(largest, Math.abs(d[i] - d[i - 1]));
  return largest;
}

/** A linear step size in dBFS, floored at -96 dB. */
export function stepDb(step: number): number {
  return step > 0
    ? Math.max(JOIN_FLOOR_DB, 20 * Math.log10(step))
    : JOIN_FLOOR_DB;
}

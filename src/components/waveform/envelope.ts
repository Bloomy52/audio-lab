export interface Envelope {
  min: Float32Array;
  max: Float32Array;
  step: number;
}
/** Min/max pyramid so long files draw quickly at any zoom. */
export function envelopes(data: Float32Array) {
  const levels: Envelope[] = [];
  let step = 64;
  let min = new Float32Array(Math.ceil(data.length / step)),
    max = new Float32Array(min.length);
  for (let b = 0; b < min.length; b++) {
    let lo = Infinity,
      hi = -Infinity;
    for (let i = b * step; i < Math.min((b + 1) * step, data.length); i++) {
      lo = Math.min(lo, data[i]);
      hi = Math.max(hi, data[i]);
    }
    min[b] = lo;
    max[b] = hi;
  }
  levels.push({ min, max, step });
  while (min.length > 1) {
    const a = new Float32Array(Math.ceil(min.length / 2)),
      b = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) {
      a[i] = Math.min(min[i * 2], min[i * 2 + 1] ?? min[i * 2]);
      b[i] = Math.max(max[i * 2], max[i * 2 + 1] ?? max[i * 2]);
    }
    min = a;
    max = b;
    step *= 2;
    levels.push({ min, max, step });
  }
  return levels;
}

const cache = new WeakMap<AudioBuffer, Envelope[][]>();

/** Envelope pyramids for every channel, built once per buffer and shared. */
export function bufferEnvelopes(buffer: AudioBuffer): Envelope[][] {
  let levels = cache.get(buffer);
  if (!levels) {
    levels = Array.from({ length: buffer.numberOfChannels }, (_, ch) =>
      envelopes(buffer.getChannelData(ch)),
    );
    cache.set(buffer, levels);
  }
  return levels;
}

/**
 * Lowest and highest sample in frames [first, last) of one channel. Uses the
 * coarsest pyramid level finer than `framesPerPixel`, so a column of a long
 * file costs a few blocks rather than every sample. Returns min > max when
 * the range is empty.
 */
export function peakRange(
  levels: Envelope[],
  data: Float32Array,
  first: number,
  last: number,
  framesPerPixel: number,
): { min: number; max: number } {
  let min = 1,
    max = -1;
  const level = levels.filter((l) => l.step <= framesPerPixel).at(-1);
  if (level) {
    const end = Math.min(
      level.min.length - 1,
      Math.floor((last - 1) / level.step),
    );
    for (let b = Math.floor(first / level.step); b <= end; b++) {
      min = Math.min(min, level.min[b]);
      max = Math.max(max, level.max[b]);
    }
  } else {
    for (let i = first; i < last; i++) {
      min = Math.min(min, data[i]);
      max = Math.max(max, data[i]);
    }
  }
  return { min, max };
}

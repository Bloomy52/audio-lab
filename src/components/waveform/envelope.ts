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

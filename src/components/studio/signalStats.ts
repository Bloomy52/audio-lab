export const SIGNAL_FLOOR_DB = -96;

export interface RegionStats {
  peakDb: number;
  rmsDb: number;
  crestDb: number;
  dcOffset: number;
  durationSec: number;
  periodLabel: string;
}

/**
 * Measures peak, RMS, crest factor, DC offset, and musical/cycle rate
 * across all channels for integer frames `[start, end)`.
 */
export function analyzeRegion(
  channels: readonly Float32Array[],
  start: number,
  end: number,
  sampleRate: number,
): RegionStats {
  const s = Math.max(0, Math.floor(start));
  const e = Math.max(s, Math.floor(end));
  const frames = e - s;
  const durationSec = sampleRate > 0 ? frames / sampleRate : 0;
  if (frames < 1 || channels.length === 0) {
    return {
      peakDb: SIGNAL_FLOOR_DB,
      rmsDb: SIGNAL_FLOOR_DB,
      crestDb: 0,
      dcOffset: 0,
      durationSec,
      periodLabel: "—",
    };
  }
  let peak = 0;
  let sumSq = 0;
  let totalCount = 0;
  let worstDc = 0;
  for (const data of channels) {
    const last = Math.min(e, data.length);
    let chSum = 0;
    let chCount = 0;
    for (let i = s; i < last; i++) {
      const v = data[i];
      const abs = Math.abs(v);
      if (abs > peak) peak = abs;
      sumSq += v * v;
      chSum += v;
      chCount++;
    }
    if (chCount > 0) {
      totalCount += chCount;
      const mean = chSum / chCount;
      if (Math.abs(mean) > Math.abs(worstDc)) worstDc = mean;
    }
  }
  const rms = totalCount > 0 ? Math.sqrt(sumSq / totalCount) : 0;
  const toDb = (linear: number) =>
    linear > 0
      ? Math.max(SIGNAL_FLOOR_DB, 20 * Math.log10(linear))
      : SIGNAL_FLOOR_DB;
  const peakDb = toDb(peak);
  const rmsDb = toDb(rms);
  const crestDb = peak > 0 && rms > 0 ? Math.max(0, peakDb - rmsDb) : 0;

  let periodLabel = `${durationSec.toFixed(3)} s`;
  if (durationSec > 0 && durationSec < 0.1)
    periodLabel = `${(1 / durationSec).toFixed(1)} Hz`;
  else if (durationSec >= 0.25 && durationSec <= 16)
    periodLabel = `${((60 * 4) / durationSec).toFixed(1)} BPM (4/4)`;

  return {
    peakDb,
    rmsDb,
    crestDb,
    dcOffset: worstDc,
    durationSec,
    periodLabel,
  };
}

/**
 * Finds the first rising zero-crossing index so an oscilloscope window of
 * `windowLen` samples stays phase-locked on periodic tones.
 */
export function risingTriggerIndex(
  samples: Float32Array,
  windowLen: number,
): number {
  const limit = Math.max(1, samples.length - windowLen);
  for (let i = 1; i < limit; i++) {
    if (samples[i - 1] <= 0 && samples[i] > 0) return i;
  }
  return 0;
}

export function formatSignalDb(db: number): string {
  if (db <= SIGNAL_FLOOR_DB) return "−96.0 dBFS";
  const rounded = Math.abs(db) < 0.05 ? "0.0" : db.toFixed(1).replace("-", "−");
  return `${rounded} dBFS`;
}

export function formatSigned(value: number): string {
  if (Math.abs(value) < 0.0005) return "0.000";
  return `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(3)}`;
}

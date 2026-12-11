import type { DynamicRangeCompressorConfig } from "../../types/audio";

type Settings = Omit<DynamicRangeCompressorConfig, "enabled">;

export const COMPRESSOR_PRESETS: { name: string; settings: Settings }[] = [
  {
    name: "Gentle master",
    settings: {
      thresholdDb: -16,
      ratio: 2.5,
      attackMs: 25,
      releaseMs: 200,
      makeupGainDb: 1.5,
    },
  },
  {
    name: "Punchy beats",
    settings: {
      thresholdDb: -14,
      ratio: 5,
      attackMs: 40,
      releaseMs: 100,
      makeupGainDb: 2.5,
    },
  },
  {
    name: "Voice clarity",
    settings: {
      thresholdDb: -20,
      ratio: 4,
      attackMs: 15,
      releaseMs: 150,
      makeupGainDb: 3,
    },
  },
  {
    name: "Fast peaks",
    settings: {
      thresholdDb: -3,
      ratio: 16,
      attackMs: 5,
      releaseMs: 50,
      makeupGainDb: 0,
    },
  },
];

export const COMPRESSOR_CONTROLS: {
  key: keyof Settings;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "thresholdDb", label: "Threshold (dB)", min: -40, max: 0, step: 1 },
  { key: "ratio", label: "Ratio", min: 1, max: 20, step: 0.5 },
  { key: "attackMs", label: "Attack (ms)", min: 1, max: 100, step: 1 },
  { key: "releaseMs", label: "Release (ms)", min: 10, max: 1000, step: 10 },
  {
    key: "makeupGainDb",
    label: "Makeup gain (dB)",
    min: 0,
    max: 12,
    step: 0.5,
  },
];

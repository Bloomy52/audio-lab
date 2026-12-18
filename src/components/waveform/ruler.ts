/**
 * Tick layout for the frame ruler. Steps are counted in frames, so every tick
 * sits on a whole frame however far the waveform is zoomed in. A step that is
 * round in seconds (1 s, 0.5 s …) is preferred; when that isn't a whole number
 * of frames (deep zoom, or 44.1 kHz), the step is round in frames instead.
 */
export interface RulerTicks {
  /** Frames with a labelled major tick. */
  major: number[];
  /** Frames with a short unlabelled tick (never a major frame). */
  minor: number[];
  stepFrames: number;
  /** Decimal places that tell neighbouring major ticks apart in seconds. */
  decimals: number;
}

/** The smallest 1/2/5 × 10^n whole number of frames that is at least `raw`. */
export function niceFrames(raw: number): number {
  if (raw <= 1) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) {
    const step = Math.round(m * magnitude);
    if (step >= raw) return step;
  }
  return Math.round(10 * magnitude);
}

export function rulerTicks(
  originSec: number,
  visibleSec: number,
  widthPx: number,
  sampleRate: number,
  /** Minimum space between labelled ticks; frame numbers need room. */
  minLabelPx = 110,
): RulerTicks {
  const framesPerPx = (visibleSec * sampleRate) / Math.max(1, widthPx);
  const rawFrames = framesPerPx * minLabelPx;
  const secondsStep = niceSeconds(rawFrames / sampleRate) * sampleRate;
  const stepFrames =
    Math.abs(secondsStep - Math.round(secondsStep)) < 1e-6 && secondsStep >= 1
      ? Math.round(secondsStep)
      : niceFrames(rawFrames);
  // Minor ticks: the finest whole-frame tenth, fifth or half that keeps 6px.
  const minorStep =
    [10, 5, 2]
      .map((d) => stepFrames / d)
      .find((s) => Number.isInteger(s) && s / framesPerPx >= 6) ?? 0;
  const first = Math.ceil(originSec * sampleRate);
  const last = Math.floor((originSec + visibleSec) * sampleRate);
  const major: number[] = [];
  for (
    let f = Math.ceil(first / stepFrames) * stepFrames;
    f <= last;
    f += stepFrames
  )
    major.push(f);
  const minor: number[] = [];
  if (minorStep)
    for (
      let f = Math.ceil(first / minorStep) * minorStep;
      f <= last;
      f += minorStep
    )
      if (f % stepFrames !== 0) minor.push(f);
  return {
    major,
    minor,
    stepFrames,
    decimals: labelDecimals(stepFrames / sampleRate),
  };
}

/** The smallest 1/2/5 × 10^n seconds that is at least `raw`. */
function niceSeconds(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10])
    if (m * magnitude >= raw * (1 - 1e-9)) return m * magnitude;
  return 10 * magnitude;
}

/** Fewest decimals (up to 6) that show the step within 1% of its value. */
function labelDecimals(stepSec: number): number {
  for (let d = 0; d < 6; d++)
    if (Math.abs(Number(stepSec.toFixed(d)) - stepSec) <= stepSec * 0.01)
      return d;
  return 6;
}

/** A horizontal span [from, to] in CSS pixels. */
export type Span = readonly [number, number];

/**
 * Where a label of `width` wanting to start at `x` can go: moved right past
 * any handle it would overlap, 3px clear.
 */
export function clearOf(x: number, width: number, handles: Span[]) {
  for (const [a, b] of [...handles].sort((p, q) => p[0] - q[0]))
    if (b + 3 > x && a - 3 < x + width) x = b + 3;
  return x;
}

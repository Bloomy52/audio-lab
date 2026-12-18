/**
 * Canvas colors. Canvas drawing can't use CSS variables directly, so this
 * reads the active theme's waveform tokens (styles/tokens.css and
 * styles/themes.css) from the canvas element at draw time.
 */
export interface WaveformTheme {
  background: string;
  rulerBackground: string;
  grid: string;
  timeLabel: string;
  channelLabel: string;
  channels: [string, string];
  outsideLoop: string;
  loopIn: string;
  loopOut: string;
  /** Text on the In and Out handle tabs. */
  loopInk: string;
  playhead: string;
  font: string;
  /** Filled envelope, or separated bars. */
  style: "fill" | "bars";
  /** How the In and Out handles are marked. */
  handle: "tab" | "flag" | "caliper";
}

export function readWaveformTheme(el: Element): WaveformTheme {
  const style = getComputedStyle(el);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    background: token("--color-wave-bg"),
    rulerBackground: token("--color-wave-ruler-bg"),
    grid: token("--color-wave-grid"),
    timeLabel: token("--color-wave-label"),
    channelLabel: token("--color-wave-channel-label"),
    channels: [token("--color-wave-1"), token("--color-wave-2")],
    outsideLoop: token("--color-wave-shade"),
    loopIn: token("--color-loop-in"),
    loopOut: token("--color-loop-out"),
    loopInk: token("--color-loop-ink"),
    playhead: token("--color-playhead"),
    font: token("--font-ui"),
    style: token("--wave-style") === "bars" ? "bars" : "fill",
    handle:
      (["flag", "caliper"] as const).find(
        (h) => h === token("--wave-handle"),
      ) ?? "tab",
  };
}

/**
 * Optional tools. Any theme can turn any tool on; each theme lists the tools
 * it turns on by default (THEMES[].tools). A person's own choice overrides
 * the theme default and is kept when they switch themes.
 */
export const TOOLS = [
  {
    id: "frameRuler",
    name: "Frame ruler",
    description: "Seconds and frame numbers along the top of the waveform.",
  },
  {
    id: "levelMeter",
    name: "Level meter",
    description:
      "Live peak level of each channel while audio plays, before monitor volume.",
  },
  {
    id: "loopPreview",
    name: "Loop preview",
    description:
      "The loop played three times in a row, with the join magnified to spot clicks.",
  },
  {
    id: "screenQueue",
    name: "Queue on screen",
    description: "Shows the batch queue on a backlit display panel.",
  },
  {
    id: "slicePads",
    name: "Slice pads & pitch",
    description:
      "Trigger loop slices as pads (keys 1–8) and audition pitch shifts.",
  },
  {
    id: "signalScope",
    name: "Signal scope",
    description:
      "Triggered oscilloscope, live spectrum, hover cursor readout, and Peak/RMS/DC metrics.",
  },
  {
    id: "consoleMonitor",
    name: "Console monitor",
    description:
      "Mono/L/R/Dim/Mute monitor routing, held peak with CLIP latch, and phase correlation.",
  },
] as const;

export type ToolId = (typeof TOOLS)[number]["id"];

export const TOOLS_STORAGE_KEY = "audio-lab-tools";

export const isToolId = (value: unknown): value is ToolId =>
  TOOLS.some((t) => t.id === value);

/**
 * The themes a person can pick. Each id matches a [data-theme] block in
 * styles/themes.css; "refined" is the default and also lives in tokens.css.
 * Keep THEME_STORAGE_KEY in sync with public/theme-init.js. `tools` lists the
 * optional tools (theme/tools.ts) the theme turns on by default.
 */
import type { ToolId } from "./tools";

export const THEMES = [
  {
    id: "refined",
    name: "Refined",
    description: "Navy and teal. Calm and uncluttered.",
    swatches: ["#0e1726", "#2dd4bf", "#38bdf8"],
    tools: [] as readonly ToolId[],
  },
  {
    id: "sampler",
    name: "Sampler",
    description: "Graphite keys and a backlit amber screen.",
    swatches: ["#1e1d1b", "#ffb547", "#1a1205"],
    tools: ["screenQueue", "slicePads"] as readonly ToolId[],
  },
  {
    id: "instrument",
    name: "Instrument",
    description: "Slate faceplate, steel waveform, signal yellow.",
    swatches: ["#1b2128", "#c9d3dd", "#f2c230"],
    tools: ["frameRuler", "signalScope"] as readonly ToolId[],
  },
  {
    id: "console",
    name: "Console",
    description: "Console green, cream labels, green In and red Out.",
    swatches: ["#18201d", "#e8e2d0", "#e5484d"],
    tools: ["levelMeter", "consoleMonitor"] as readonly ToolId[],
  },
  {
    id: "loop",
    name: "Loop",
    description: "Deep violet, with coral where the loop joins.",
    swatches: ["#15132a", "#7c6cff", "#ff8a5b"],
    tools: ["loopPreview"] as readonly ToolId[],
  },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const DEFAULT_THEME: ThemeId = "refined";
export const THEME_STORAGE_KEY = "audio-lab-theme";

export const themeDefaultTools = (id: ThemeId): readonly ToolId[] =>
  THEMES.find((t) => t.id === id)?.tools ?? [];

export const isThemeId = (value: unknown): value is ThemeId =>
  THEMES.some((t) => t.id === value);

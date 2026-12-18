import { useSyncExternalStore } from "react";
import { themeDefaultTools } from "../theme/themes";
import {
  TOOLS,
  TOOLS_STORAGE_KEY,
  isToolId,
  type ToolId,
} from "../theme/tools";
import { useTheme } from "./useTheme";

/** A person's own on/off choices. Tools without one follow the theme. */
export type ToolOverrides = Readonly<Partial<Record<ToolId, boolean>>>;

const listeners = new Set<() => void>();
let overrides: ToolOverrides = load();

function parse(raw: string | null): ToolOverrides {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object") return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        ([id, on]) => isToolId(id) && typeof on === "boolean",
      ),
    );
  } catch {
    return {};
  }
}

function load(): ToolOverrides {
  try {
    return parse(localStorage.getItem(TOOLS_STORAGE_KEY));
  } catch {
    return {};
  }
}

function update(next: ToolOverrides) {
  overrides = next;
  try {
    if (Object.keys(next).length)
      localStorage.setItem(TOOLS_STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(TOOLS_STORAGE_KEY);
  } catch {
    // Storage unavailable: the choice lasts for this page only.
  }
  listeners.forEach((notify) => notify());
}

export function setToolEnabled(id: ToolId, enabled: boolean) {
  update({ ...overrides, [id]: enabled });
}

/** Forget the person's choices so every tool follows the theme again. */
export function resetTools() {
  update({});
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  // Follow choices made in another tab.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== TOOLS_STORAGE_KEY) return;
    overrides = parse(e.newValue);
    listeners.forEach((n) => n());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: ToolOverrides = {};

/** Every tool with whether it's on, and whether that's the theme's default. */
export function useTools() {
  const theme = useTheme();
  const own = useSyncExternalStore(
    subscribe,
    () => overrides,
    () => EMPTY,
  );
  const defaults = themeDefaultTools(theme);
  return {
    tools: TOOLS.map((tool) => {
      const byDefault = defaults.includes(tool.id);
      return { ...tool, byDefault, enabled: own[tool.id] ?? byDefault };
    }),
    customized: Object.keys(own).length > 0,
  };
}

export function useToolEnabled(id: ToolId): boolean {
  return useTools().tools.find((t) => t.id === id)?.enabled ?? false;
}

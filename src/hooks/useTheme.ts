import { useSyncExternalStore } from "react";
import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  isThemeId,
  type ThemeId,
} from "../theme/themes";

// The active theme is the data-theme attribute on <html>. public/theme-init.js
// sets it from storage before the app loads, so there is no flash of the
// default theme; this store keeps React in step with it.
const listeners = new Set<() => void>();

function readTheme(): ThemeId {
  const value = document.documentElement.dataset.theme;
  return isThemeId(value) ? value : DEFAULT_THEME;
}

function applyTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id;
  listeners.forEach((notify) => notify());
}

export function setTheme(id: ThemeId) {
  applyTheme(id);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // Storage can be unavailable (private mode, blocked); the choice then
    // lasts for this page only.
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  // Follow a theme picked in another tab.
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY && isThemeId(e.newValue))
      applyTheme(e.newValue);
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

/** The active theme id, re-rendering when it changes. */
export function useTheme(): ThemeId {
  return useSyncExternalStore(subscribe, readTheme, () => DEFAULT_THEME);
}

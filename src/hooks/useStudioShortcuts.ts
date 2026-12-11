import { useEffect } from "react";
import type { StudioPlayback } from "./useStudioPlayer";

/** Space: play/pause. L: toggle looping. Ignored inside controls and dialogs. */
export function useStudioShortcuts(
  active: boolean,
  { togglePlay, setLooping }: StudioPlayback,
) {
  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.querySelector("dialog[open]") ||
        t.closest('button,a,input,select,textarea,[contenteditable="true"]')
      )
        return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      }
      if (e.key.toLowerCase() === "l") {
        e.preventDefault();
        setLooping((v) => !v);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [active]);
}

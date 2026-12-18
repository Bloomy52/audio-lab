import { useEffect, useRef } from "react";
import type { StudioPlayback } from "./useStudioPlayer";

/**
 * Space: play/pause. L: toggle looping. Keys 1–8: trigger sampler pad when
 * enabled. Ignored inside form inputs and dialogs.
 */
export function useStudioShortcuts(
  active: boolean,
  playback: StudioPlayback,
  onTriggerPad?: (index: number) => void,
) {
  const { togglePlay, setLooping } = playback;
  const padRef = useRef(onTriggerPad);
  padRef.current = onTriggerPad;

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
        t.closest('a,input,select,textarea,[contenteditable="true"]')
      )
        return;
      if (padRef.current && /^[1-8]$/.test(e.key)) {
        e.preventDefault();
        padRef.current(Number(e.key) - 1);
        return;
      }
      if (t.closest("button")) return;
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

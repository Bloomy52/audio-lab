import { useEffect } from "react";
import type { LoadedAudioTrack } from "../types/audio";
import type { StudioPlayback } from "./useStudioPlayer";

/**
 * Keeps the player loaded with the source audio and current loop bounds.
 * Returns a function that switches back to the source after an audition.
 */
export function useSourcePreview(
  playback: StudioPlayback,
  track: LoadedAudioTrack | null,
  start: number,
  end: number,
  crossfade: number,
  repeats: number,
) {
  const { player, looping, setPrepared } = playback;
  function load() {
    if (!track) return false;
    player.current?.loadBuffer(
      track.audioBuffer,
      start / track.sampleRate,
      end / track.sampleRate,
    );
    setPrepared(false);
    return true;
  }
  useEffect(() => {
    const p = player.current;
    if (!track || !p) return;
    // While the source is loaded, new bounds apply in place so playback
    // carries on from where it is; only a different buffer (a new track, or
    // switching back from an audition) needs a full reload.
    if (p.holds(track.audioBuffer) && end > start) {
      try {
        p.setLoopPoints(start / track.sampleRate, end / track.sampleRate);
        setPrepared(false);
        return;
      } catch {
        // Fall through to a reload for bounds the player rejects.
      }
    }
    load();
    // Crossfade and repeats invalidate any prepared audition.
  }, [track, start, end, crossfade, repeats]);
  return function sourcePreview() {
    if (load()) player.current?.setLooping(looping);
  };
}

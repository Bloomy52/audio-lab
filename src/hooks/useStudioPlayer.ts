import { useEffect, useRef, useState } from "react";
import { AudioStudioPlayer } from "../utils/audioPlayer";

/** Owns the audio player and mirrors its state into React. */
export function useStudioPlayer(
  active: boolean,
  onError: (message: string) => void,
) {
  const [playing, setPlaying] = useState(false);
  const [looping, setLooping] = useState(true);
  const [time, setTime] = useState(0);
  const [volume, setVolume] = useState(1);
  /** True while the player holds a rendered audition instead of the source. */
  const [prepared, setPrepared] = useState(false);
  const player = useRef<AudioStudioPlayer | null>(null);
  useEffect(() => {
    const p = new AudioStudioPlayer();
    player.current = p;
    p.onTimeUpdate(setTime);
    p.onStateChange(setPlaying);
    return () => p.dispose();
  }, []);
  useEffect(() => {
    if (!active) player.current?.pause();
  }, [active]);
  useEffect(() => {
    player.current?.setLooping(looping);
  }, [looping]);
  function togglePlay() {
    void player.current?.togglePlay().catch((err) => onError(String(err)));
  }
  function changeVolume(v: number) {
    setVolume(v);
    player.current?.setVolume(v);
  }
  return {
    player,
    playing,
    looping,
    setLooping,
    time,
    volume,
    changeVolume,
    prepared,
    setPrepared,
    togglePlay,
  };
}
export type StudioPlayback = ReturnType<typeof useStudioPlayer>;

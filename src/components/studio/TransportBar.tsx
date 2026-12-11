import type { StudioPlayback } from "../../hooks/useStudioPlayer";

export function TransportBar({
  playback,
  onRewind,
  onJumpToLoopStart,
}: {
  playback: StudioPlayback;
  onRewind: () => void;
  onJumpToLoopStart: () => void;
}) {
  const { playing, looping, volume, prepared, time } = playback;
  return (
    <div className="panel actions">
      <button onClick={playback.togglePlay}>
        {playing ? "Pause" : "Play"}
      </button>
      <button onClick={onRewind}>Rewind / source preview</button>
      <button onClick={onJumpToLoopStart}>Jump to loop start</button>
      <button
        aria-pressed={looping}
        onClick={() => playback.setLooping(!looping)}
      >
        Loop {looping ? "on" : "off"}
      </button>
      <label>
        Monitor volume
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => playback.changeVolume(Number(e.target.value))}
        />
      </label>
      <span>
        {prepared ? "Prepared loop" : "Source"} · {time.toFixed(3)} s
      </span>
    </div>
  );
}

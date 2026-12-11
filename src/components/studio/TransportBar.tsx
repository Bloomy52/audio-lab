import type { ReactNode } from "react";
import type { StudioPlayback } from "../../hooks/useStudioPlayer";
import { formatClock, formatSeconds } from "../../utils/formatTime";

const icons = {
  play: <path d="M4 2.5v11l9-5.5z" fill="currentColor" />,
  pause: <path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor" />,
  rewind: (
    <path
      d="M3 3v10M13 3 6 8l7 5z"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="currentColor"
    />
  ),
  toStart: (
    <path
      d="M2 8h8M7 4l4 4-4 4M13 3v10"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
    />
  ),
  loop: (
    <path
      d="M3 9V7a3 3 0 0 1 3-3h6M10 2l2 2-2 2M13 7v2a3 3 0 0 1-3 3H4M6 14l-2-2 2-2"
      stroke="currentColor"
      strokeWidth="1.5"
      fill="none"
    />
  ),
};
const Icon = ({ name }: { name: keyof typeof icons }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    {icons[name]}
  </svg>
);

export function TransportBar({
  playback,
  loop,
  onRewind,
  onJumpToLoopStart,
  meter,
}: {
  playback: StudioPlayback;
  /** Loop bounds in frames, for the readouts. */
  loop: { start: number; end: number; sampleRate: number };
  /** Optional level meter, shown after the volume control. */
  meter?: ReactNode;
  onRewind: () => void;
  onJumpToLoopStart: () => void;
}) {
  const { playing, looping, volume, prepared, time } = playback;
  const { start, end, sampleRate } = loop;
  return (
    <div className="transport">
      <button
        className="play"
        aria-label={playing ? "Pause" : "Play"}
        title={playing ? "Pause (Space)" : "Play (Space)"}
        onClick={playback.togglePlay}
      >
        <Icon name={playing ? "pause" : "play"} />
      </button>
      <button
        className="icon-button"
        aria-label="Rewind / source preview"
        title="Rewind / source preview"
        onClick={onRewind}
      >
        <Icon name="rewind" />
      </button>
      <button
        className="icon-button"
        aria-label="Jump to loop start"
        title="Jump to loop start"
        onClick={onJumpToLoopStart}
      >
        <Icon name="toStart" />
      </button>
      <button
        aria-pressed={looping}
        title="Toggle looping (L)"
        onClick={() => playback.setLooping(!looping)}
      >
        <Icon name="loop" />
        Loop {looping ? "on" : "off"}
      </button>
      <label className="volume">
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
      {meter}
      <dl className="readouts">
        <div className="readout">
          <dt>{prepared ? "Prepared loop" : "Source"}</dt>
          <dd>{formatClock(time)}</dd>
        </div>
        <div className="readout">
          <dt>In</dt>
          <dd>{formatSeconds(start / sampleRate)}</dd>
        </div>
        <div className="readout">
          <dt>Out</dt>
          <dd>{formatSeconds(end / sampleRate)}</dd>
        </div>
        <div className="readout">
          <dt>Length</dt>
          <dd>{formatSeconds((end - start) / sampleRate)}</dd>
        </div>
      </dl>
    </div>
  );
}

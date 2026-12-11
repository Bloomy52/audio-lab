import type { LoadedAudioTrack } from "../../types/audio";
import { Warnings } from "../common/Warnings";

export function TrackInfo({
  track,
  selectedStream,
  disabled,
  onSelectStream,
}: {
  track: LoadedAudioTrack;
  selectedStream: number;
  disabled: boolean;
  onSelectStream: (stream: number) => void;
}) {
  const { detectedLoop } = track;
  return (
    <div className="track-info">
      <div className="track-title">
        <h3 className="filename">{track.name}</h3>
        <ul className="meta">
          <li>{track.sampleRate.toLocaleString()} Hz</li>
          <li>
            {track.channels === 1 ? "Mono" : `${track.channels} channels`}
          </li>
          <li>{track.audioBuffer.length.toLocaleString()} frames</li>
          <li>{track.duration.toFixed(3)} s</li>
          {detectedLoop && (
            <li className="success">
              Imported {detectedLoop.source} loop: frames{" "}
              {detectedLoop.loopStartSample.toLocaleString()}–
              {detectedLoop.loopEndSample.toLocaleString()}
            </li>
          )}
        </ul>
      </div>
      {track.info.streams.length > 1 && (
        <label className="inline-field">
          Audio track
          <select
            disabled={disabled}
            value={selectedStream}
            onChange={(e) => onSelectStream(Number(e.target.value))}
          >
            {track.info.streams.map((s) => (
              <option key={s.index} value={s.index}>
                {s.description}
              </option>
            ))}
          </select>
        </label>
      )}
      <Warnings items={track.info.warnings} />
    </div>
  );
}

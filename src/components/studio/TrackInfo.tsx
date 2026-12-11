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
  return (
    <div className="panel">
      <h3 className="filename">{track.name}</h3>
      <p>
        {track.sampleRate.toLocaleString()} Hz ·{" "}
        {track.channels === 1 ? "Mono" : `${track.channels} channels`} ·{" "}
        {track.audioBuffer.length.toLocaleString()} frames ·{" "}
        {track.duration.toFixed(6)} s
      </p>
      {track.detectedLoop && (
        <p className="success">
          Imported {track.detectedLoop.source}: frames{" "}
          {track.detectedLoop.loopStartSample}–
          {track.detectedLoop.loopEndSample} (exclusive end).
        </p>
      )}
      <Warnings items={track.info.warnings} />
      {track.info.streams.length > 1 && (
        <label>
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
    </div>
  );
}

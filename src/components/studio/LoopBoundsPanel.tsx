import type { LoopBounds } from "../../hooks/useLoopBounds";
import type { LoadedAudioTrack } from "../../types/audio";

export function LoopBoundsPanel({
  track,
  bounds,
  disabled,
}: {
  track: LoadedAudioTrack;
  bounds: LoopBounds;
  disabled: boolean;
}) {
  const { start, end, commitDraft, changeBounds, snap } = bounds;
  const { detectedLoop, sampleRate } = track;
  const commitOnEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") commitDraft();
  };
  return (
    <fieldset disabled={disabled} className="panel">
      <legend>Loop bounds (source frames, exclusive end)</legend>
      <div className="actions">
        <label>
          Loop start frame
          <input
            type="number"
            min={0}
            max={end - 1}
            step={1}
            value={bounds.draftStart}
            onChange={(e) => bounds.setDraftStart(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={commitOnEnter}
          />
        </label>
        <label>
          Loop end frame
          <input
            type="number"
            min={start + 1}
            max={track.audioBuffer.length}
            step={1}
            value={bounds.draftEnd}
            onChange={(e) => bounds.setDraftEnd(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={commitOnEnter}
          />
        </label>
        <button onClick={() => changeBounds(0, track.audioBuffer.length)}>
          Select full track
        </button>
      </div>
      <p>
        Start {(start / sampleRate).toFixed(6)} s · end{" "}
        {(end / sampleRate).toFixed(6)} s · length{" "}
        {((end - start) / sampleRate).toFixed(6)} s
      </p>
      <div className="actions">
        <button onClick={() => snap("start")}>Snap loop in</button>
        <button onClick={() => snap("end")}>Snap loop out</button>
        <button onClick={() => snap("both")}>Snap both</button>
        <button
          onClick={() => {
            if (detectedLoop)
              changeBounds(
                detectedLoop.loopStartSample,
                detectedLoop.loopEndSample,
              );
          }}
          disabled={!detectedLoop}
        >
          Restore imported markers
        </button>
      </div>
      <p>
        Snapping adjusts channel-1 crossings and can change timing. It is
        optional; imported markers stay unchanged unless you edit them.
      </p>
    </fieldset>
  );
}

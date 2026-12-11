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
  const { detectedLoop } = track;
  const commitOnEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") commitDraft();
  };
  return (
    <fieldset disabled={disabled} className="panel">
      <legend>Loop bounds</legend>
      <div className="fields">
        <label className="loop-in">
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
        <label className="loop-out">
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
      </div>
      <div
        className="segmented"
        role="group"
        aria-label="Snap to zero crossing"
      >
        <button onClick={() => snap("start")}>Snap loop in</button>
        <button onClick={() => snap("end")}>Snap loop out</button>
        <button onClick={() => snap("both")}>Snap both</button>
      </div>
      <div className="actions">
        <button onClick={() => changeBounds(0, track.audioBuffer.length)}>
          Select full track
        </button>
        <button
          className="quiet"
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
      <p className="hint">
        Frames are source frames; the end frame is exclusive. Snapping moves a
        point to the nearest zero crossing on channel 1, which can shift timing
        slightly. Imported markers stay unchanged unless you edit them.
      </p>
    </fieldset>
  );
}

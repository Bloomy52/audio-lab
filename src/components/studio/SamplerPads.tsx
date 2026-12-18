import { useId } from "react";
import {
  MAX_SEMITONES,
  MIN_SEMITONES,
  SLICE_COUNTS,
  formatPitch,
  type SliceCount,
  type SliceRange,
} from "./sampler";

/**
 * Tactile phrase-sampler pads and pitch preview for the current loop region.
 * Clicking a pad triggers that slice; Shift-clicking spans two pads into loop
 * bounds. Keys 1-8 trigger the first eight pads from the studio.
 */
export function SamplerPads({
  slices,
  sliceCount,
  onSliceCountChange,
  semitones,
  onSemitonesChange,
  activePad,
  selectedPad,
  sampleRate,
  disabled,
  onTriggerPad,
  onSetLoopToPad,
}: {
  slices: readonly SliceRange[];
  sliceCount: SliceCount;
  onSliceCountChange: (count: SliceCount) => void;
  semitones: number;
  onSemitonesChange: (semitones: number) => void;
  activePad: number | null;
  selectedPad: number | null;
  sampleRate: number;
  disabled: boolean;
  onTriggerPad: (index: number, shiftKey: boolean) => void;
  onSetLoopToPad: () => void;
}) {
  const headingId = useId();
  return (
    <section className="sampler-pads" aria-labelledby={headingId}>
      <div className="sampler-pads-head">
        <div className="sampler-pads-title">
          <h3 id={headingId}>Sampler pads</h3>
          <p className="hint">
            Click or press 1–8 to trigger slices. Shift-click two pads to set
            loop bounds.
          </p>
        </div>
        <div className="sampler-controls">
          <div className="segmented" role="group" aria-label="Slice count">
            {SLICE_COUNTS.map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={sliceCount === count}
                disabled={disabled}
                onClick={() => onSliceCountChange(count)}
              >
                {count}
              </button>
            ))}
          </div>
          <label className="sampler-pitch">
            <span>Pitch</span>
            <input
              type="range"
              min={MIN_SEMITONES}
              max={MAX_SEMITONES}
              step={1}
              value={semitones}
              disabled={disabled}
              onChange={(e) => onSemitonesChange(Number(e.target.value))}
            />
            <span className="sampler-pitch-value">{formatPitch(semitones)}</span>
          </label>
          {semitones !== 0 && (
            <button
              type="button"
              className="quiet"
              disabled={disabled}
              onClick={() => onSemitonesChange(0)}
            >
              Reset
            </button>
          )}
          <button
            type="button"
            disabled={disabled || selectedPad === null}
            onClick={onSetLoopToPad}
          >
            Loop to pad
          </button>
        </div>
      </div>
      <div className="pad-grid" data-count={slices.length}>
        {slices.map((slice, i) => {
          const ms = Math.round(((slice.end - slice.start) / sampleRate) * 1000);
          return (
            <button
              key={slice.index}
              type="button"
              className="sampler-pad"
              disabled={disabled}
              aria-pressed={selectedPad === i}
              data-playing={activePad === i ? "true" : undefined}
              onClick={(e) => onTriggerPad(i, e.shiftKey)}
            >
              <span className="pad-top">
                <strong>
                  <span className="visually-hidden">Pad </span>
                  {String(i + 1).padStart(2, "0")}
                </strong>
                {i < 8 && (
                  <kbd aria-hidden="true">{i + 1}</kbd>
                )}
              </span>
              <span className="pad-ms">{ms} ms</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

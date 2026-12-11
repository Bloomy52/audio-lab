import type { StudioExport } from "../../hooks/useStudioExport";

/** Whole track vs. loop region, with the region-only crossfade and repeats. */
export function ExportContentPanel({
  exporter,
  loopFrames,
  sampleRate,
  disabled,
}: {
  exporter: StudioExport;
  loopFrames: number;
  sampleRate: number;
  disabled: boolean;
}) {
  const { regionOnly, crossfade, repeats, fadeFrames } = exporter;
  return (
    <fieldset disabled={disabled} className="panel">
      <legend>Export content</legend>
      <label>
        Content
        <select
          value={regionOnly ? "region" : "whole"}
          onChange={(e) => exporter.setRegionOnly(e.target.value === "region")}
        >
          <option value="whole">
            Whole track with selected loop markers (keeps intro/tail)
          </option>
          <option value="region">Loop region only</option>
        </select>
      </label>
      {regionOnly && (
        <>
          <label>
            Overlap crossfade (ms)
            <input
              type="range"
              min={0}
              max={250}
              step={1}
              value={crossfade}
              onChange={(e) => exporter.setCrossfade(Number(e.target.value))}
            />
            {crossfade} ms
          </label>
          <label>
            Repeats
            <select
              value={repeats}
              onChange={(e) => exporter.setRepeats(Number(e.target.value))}
            >
              {[1, 2, 4, 8].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </label>
          <p className="hint">
            Overlap shortens each loop by {fadeFrames} frames. Export length:{" "}
            {(((loopFrames - fadeFrames) * repeats) / sampleRate).toFixed(6)} s.
            Embedded markers cover one repetition.
          </p>
          <button onClick={() => void exporter.audition()}>
            Audition loop / crossfade
          </button>
        </>
      )}
    </fieldset>
  );
}

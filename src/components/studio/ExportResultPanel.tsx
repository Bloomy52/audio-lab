import type { ExportResult } from "../../hooks/useStudioExport";
import { Warnings } from "../common/Warnings";

export function ExportResultPanel({
  result,
  stale,
  showPreview,
}: {
  result: ExportResult;
  stale: boolean;
  showPreview: boolean;
}) {
  return (
    <div className="result">
      <h3>
        {stale
          ? "Previous rendered output — settings have changed"
          : "Rendered output ready"}
      </h3>
      <p className="filename">{result.name}</p>
      <p className="hint">
        {result.sampleRate} Hz · {result.channels} channel(s)
      </p>
      <Warnings items={result.warnings} />
      <a className="button" href={result.url} download={result.name}>
        Download rendered file
      </a>
      {showPreview && (
        <>
          <audio
            controls
            src={result.url}
            aria-label="Rendered output preview"
          />
          <p className="hint">
            Browser playback support varies by format. The download remains
            available if this player cannot decode it.
          </p>
        </>
      )}
    </div>
  );
}

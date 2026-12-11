import type { BatchQueue } from "../../hooks/useBatchQueue";
import type { AudioFormat, BatchQueueItem } from "../../types/audio";
import { saveBlob } from "../../utils/saveBlob";
import { Warnings } from "../common/Warnings";

export function QueueItem({
  item,
  batch,
}: {
  item: BatchQueueItem;
  batch: BatchQueue;
}) {
  const { busy, zipBusy } = batch;
  // Started jobs keep their own settings; pending ones follow the form.
  const format: AudioFormat =
    item.status === "completed" || item.status === "processing"
      ? item.options.format
      : batch.options.format;
  return (
    <li className="panel">
      <div className="row">
        <strong className="filename">{item.name}</strong>
        <span>
          {(item.sizeBytes / 1e6).toFixed(2)} MB → {format.toUpperCase()} ·{" "}
          {item.status}
        </span>
      </div>
      {item.status === "processing" && (
        <progress
          max={100}
          value={item.progress}
          aria-label={`Conversion progress for ${item.name}`}
        />
      )}
      <p>
        {item.outputFileName}
        {item.outputSizeBytes !== undefined &&
          ` · ${(item.outputSizeBytes / 1e6).toFixed(2)} MB`}
      </p>
      {item.status !== "completed" && (
        <div className="actions">
          {item.streams ? (
            <label>
              Audio track for {item.name}
              <select
                disabled={busy}
                value={item.options.audioStream ?? 0}
                onChange={(e) =>
                  batch.selectStream(item, Number(e.target.value))
                }
              >
                {item.streams.map((stream) => (
                  <option key={stream.index} value={stream.index}>
                    {stream.description}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <button
              disabled={busy}
              onClick={() => void batch.inspectTracks(item)}
            >
              Inspect audio tracks
            </button>
          )}
          <span>
            Selected audio track: {(item.options.audioStream ?? 0) + 1} (first
            by default)
          </span>
        </div>
      )}
      {item.outputBlob && (
        <button
          onClick={() => saveBlob(item.outputBlob!, item.outputFileName!)}
        >
          Download {item.outputFileName}
        </button>
      )}
      {item.errorMessage && (
        <pre role="alert" className="error">
          {item.errorMessage}
        </pre>
      )}
      <Warnings items={item.warnings} />
      <button disabled={busy || zipBusy} onClick={() => batch.remove(item.id)}>
        Remove
      </button>
    </li>
  );
}

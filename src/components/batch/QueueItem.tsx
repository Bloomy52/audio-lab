import type { BatchQueue } from "../../hooks/useBatchQueue";
import type { AudioFormat, BatchQueueItem } from "../../types/audio";
import { saveBlob } from "../../utils/saveBlob";
import { Warnings } from "../common/Warnings";

const STATUS_LABELS: Record<BatchQueueItem["status"], string> = {
  pending: "Pending",
  processing: "Converting",
  completed: "Completed",
  error: "Failed",
  cancelled: "Cancelled",
};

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
  const track = (item.options.audioStream ?? 0) + 1;
  const details = [
    item.outputFileName,
    item.outputSizeBytes !== undefined &&
      `${(item.outputSizeBytes / 1e6).toFixed(2)} MB`,
    item.status !== "completed" &&
      `Audio track ${track}${item.streams ? ` of ${item.streams.length}` : ""}`,
  ].filter(Boolean);
  return (
    <li className={`queue-row status-${item.status}`}>
      <div className="queue-name">
        <strong className="filename">{item.name}</strong>
        <span className="hint">{details.join(" · ")}</span>
        {item.status === "processing" && (
          <progress
            max={100}
            value={item.progress}
            aria-label={`Conversion progress for ${item.name}`}
          />
        )}
        {item.errorMessage && (
          <pre role="alert" className="error">
            {item.errorMessage}
          </pre>
        )}
        <Warnings items={item.warnings} />
      </div>
      <span className="queue-size">{(item.sizeBytes / 1e6).toFixed(2)} MB</span>
      <span className="queue-format">→ {format.toUpperCase()}</span>
      <span className={`badge ${item.status}`}>
        {STATUS_LABELS[item.status]}
        {item.status === "processing" && ` ${Math.round(item.progress)}%`}
      </span>
      <div className="queue-actions">
        {item.status !== "completed" &&
          (item.streams ? (
            <label className="inline-field">
              <span className="visually-hidden">
                Audio track for {item.name}
              </span>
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
              className="quiet"
              disabled={busy}
              onClick={() => void batch.inspectTracks(item)}
            >
              Inspect audio tracks
            </button>
          ))}
        {item.outputBlob && (
          <button
            aria-label={`Download ${item.outputFileName}`}
            title={item.outputFileName}
            onClick={() => saveBlob(item.outputBlob!, item.outputFileName!)}
          >
            Download
          </button>
        )}
        <button
          className="quiet"
          aria-label={`Remove ${item.name}`}
          disabled={busy || zipBusy}
          onClick={() => batch.remove(item.id)}
        >
          Remove
        </button>
      </div>
    </li>
  );
}

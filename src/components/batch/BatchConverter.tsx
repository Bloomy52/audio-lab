import { useBatchQueue } from "../../hooks/useBatchQueue";
import { useLeaveWarning } from "../../hooks/usePageGuards";
import { useToolEnabled } from "../../hooks/useTools";
import { FileDropzone } from "../common/FileDropzone";
import { ExportSettings } from "../ExportSettings";
import { BatchLayout } from "../layout/BatchLayout";
import { BatchActions } from "./BatchActions";
import { QueueItem } from "./QueueItem";

/** Wires the batch queue to its parts. Placement is BatchLayout. */
export function BatchConverter() {
  const batch = useBatchQueue();
  useLeaveWarning(batch.queue.length > 0);
  const screen = useToolEnabled("screenQueue") ? " queue-screen" : "";
  const completed = batch.queue.filter((it) => it.status === "completed");
  return (
    <BatchLayout
      source={
        <FileDropzone
          buttonLabel="Select audio files"
          hint="Or drop files here · 128 MiB per file · 192 MiB total input · 50 files maximum"
          inputLabel="Batch audio files"
          multiple
          disabled={batch.busy}
          onFiles={batch.add}
        />
      }
      outputSettings={
        <ExportSettings
          value={batch.options}
          onChange={batch.setOptions}
          disabled={batch.busy}
        />
      }
      actions={<BatchActions batch={batch} />}
      status={
        <p role="status" aria-live="polite">
          {batch.busy
            ? "Processing batch…"
            : `${completed.length} of ${batch.queue.length} files complete`}
        </p>
      }
      queue={
        batch.queue.length ? (
          <div className={`queue${screen}`}>
            <div className="queue-head" aria-hidden="true">
              <span>File</span>
              <span>Size</span>
              <span>To</span>
              <span>Status</span>
              <span />
            </div>
            <ul>
              {batch.queue.map((item) => (
                <QueueItem key={item.id} item={item} batch={batch} />
              ))}
            </ul>
          </div>
        ) : (
          <div className={`queue queue-empty${screen}`}>
            <p>
              No files yet. Files stay in this browser; a batch uses the output
              settings on the right, and adding files is paused while it runs.
            </p>
          </div>
        )
      }
    />
  );
}

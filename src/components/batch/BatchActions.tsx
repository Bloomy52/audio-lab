import type { BatchQueue } from "../../hooks/useBatchQueue";

/** Queue-wide buttons and any queue-level error. */
export function BatchActions({ batch }: { batch: BatchQueue }) {
  const { queue, busy, zipBusy, zipProgress, error } = batch;
  const hasCompleted = queue.some((it) => it.status === "completed");
  return (
    <>
      <div className="actions">
        <button
          className="primary"
          disabled={busy || !queue.some((it) => it.status !== "completed")}
          onClick={() => void batch.process()}
        >
          Convert pending / retry failed
        </button>
        {busy && <button onClick={batch.cancel}>Cancel batch</button>}
        <button
          disabled={busy || zipBusy || !hasCompleted}
          onClick={() => void batch.zipAll()}
        >
          {zipBusy
            ? `Building ZIP ${zipProgress}%`
            : "Download completed as ZIP"}
        </button>
        <button
          className="quiet"
          disabled={busy || zipBusy || !hasCompleted}
          onClick={batch.clearCompleted}
        >
          Clear completed
        </button>
        <button
          className="quiet"
          disabled={busy || zipBusy || !queue.length}
          onClick={batch.clearQueue}
        >
          Clear queue
        </button>
      </div>
      {hasCompleted && (
        <p className="hint">
          To reconvert completed items with new settings, download them first,
          then remove/re-add their source files.
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}

import type { JobState } from "../../hooks/useJobState";

/** Status message, progress with cancel, and the current error. */
export function JobStatus({ job }: { job: JobState }) {
  return (
    <>
      <p role="status" aria-live="polite">
        {job.status}
      </p>
      {job.busy && (
        <div className="actions">
          <progress
            value={job.progress}
            max={100}
            aria-label="Audio job progress"
          />
          <button onClick={job.cancel}>Cancel operation</button>
        </div>
      )}
      {job.error && (
        <pre className="error" role="alert">
          {job.error}
        </pre>
      )}
    </>
  );
}

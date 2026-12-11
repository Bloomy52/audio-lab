import { useEffect, useRef, useState } from "react";

/** Shared status, progress and cancellation for the studio's load/export jobs. */
export function useJobState() {
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const loadController = useRef<AbortController | null>(null);
  const exportController = useRef<AbortController | null>(null);
  /** Held while an export or audition runs; blocks loading another file. */
  const exportLock = useRef(false);
  useEffect(
    () => () => {
      loadController.current?.abort();
      exportController.current?.abort();
    },
    [],
  );
  function cancel() {
    loadController.current?.abort();
    exportController.current?.abort();
  }
  return {
    loading,
    setLoading,
    exporting,
    setExporting,
    busy: loading || exporting,
    progress,
    setProgress,
    status,
    setStatus,
    error,
    setError,
    loadController,
    exportController,
    exportLock,
    cancel,
  };
}
export type JobState = ReturnType<typeof useJobState>;

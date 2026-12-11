import { useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import { ffmpegService } from "../services/ffmpegService";
import type { AudioExportOptions, BatchQueueItem } from "../types/audio";
import {
  checkInputSize,
  defaultOptions,
  outputExtension,
  uniqueName,
} from "../utils/exportOptions";
import { saveBlob } from "../utils/saveBlob";

/** The batch queue and the jobs that run over it. */
export function useBatchQueue() {
  const [queue, setQueue] = useState<BatchQueueItem[]>([]);
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const [options, setOptions] = useState<AudioExportOptions>(() => ({
    ...defaultOptions(),
    format: "mp3",
    compressionMode: "lossy_cbr",
  }));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [zipBusy, setZipBusy] = useState(false);
  const zipRef = useRef(false);
  const [zipProgress, setZipProgress] = useState(0);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );
  const update = (id: string, part: Partial<BatchQueueItem>) =>
    setQueue((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...part } : it)),
    );
  function add(files: FileList | File[]) {
    if (busyRef.current) return;
    try {
      const items = Array.from(files);
      items.forEach((f) => checkInputSize(f.size));
      if (queueRef.current.length + items.length > 50)
        throw new Error("Use batches of at most 50 files.");
      if (
        [...queueRef.current.map((q) => q.file), ...items].reduce(
          (n, f) => n + f.size,
          0,
        ) >
        192 * 1024 * 1024
      )
        throw new Error("Keep total queued input below 192 MiB.");
      setQueue((prev) => [
        ...prev,
        ...items.map((file) => ({
          id: crypto.randomUUID(),
          file,
          name: file.name,
          sizeBytes: file.size,
          status: "pending" as const,
          progress: 0,
          options: { ...options },
        })),
      ]);
      setError("");
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    }
  }
  async function inspectTracks(item: BatchQueueItem) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const abort = new AbortController();
    controller.current = abort;
    try {
      const info = await ffmpegService.inspectAudio(
        new Uint8Array(await item.file.arrayBuffer()),
        item.name.split(".").pop() ?? "bin",
        0,
        abort.signal,
      );
      update(item.id, {
        streams: info.streams,
        errorMessage: undefined,
        warnings: info.warnings,
      });
    } catch (err) {
      update(item.id, {
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
      controller.current = null;
    }
  }
  async function process() {
    if (busyRef.current) return;
    const jobs = queueRef.current.filter((it) => it.status !== "completed");
    if (!jobs.length) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    const abort = new AbortController();
    controller.current = abort;
    const used = new Set(
      queueRef.current
        .filter((it) => it.status === "completed")
        .map((it) => it.outputFileName!.toLocaleLowerCase()),
    );
    let retained = queueRef.current.reduce(
      (n, it) => n + (it.outputSizeBytes ?? 0),
      0,
    );
    try {
      for (const item of jobs) {
        if (abort.signal.aborted) break;
        const applied = {
          ...structuredClone(options),
          audioStream: item.options.audioStream ?? 0,
        };
        update(item.id, {
          status: "processing",
          progress: 0,
          options: applied,
          errorMessage: undefined,
        });
        try {
          const result = await ffmpegService.transcodeAudio(
            new Uint8Array(await item.file.arrayBuffer()),
            item.name.split(".").pop() ?? "bin",
            applied,
            undefined,
            (progress) => update(item.id, { progress }),
            undefined,
            abort.signal,
          );
          if (abort.signal.aborted)
            throw new DOMException("Cancelled", "AbortError");
          if (retained + result.blob.size > 192 * 1024 * 1024)
            throw new Error(
              "Completed outputs would exceed 192 MiB. Download and clear completed files, then retry.",
            );
          retained += result.blob.size;
          const outputFileName = uniqueName(
            `${item.name.replace(/\.[^.]+$/, "")}.${outputExtension(applied.format)}`,
            used,
          );
          const warnings = [
            ...result.warnings,
            `Output: ${result.info.sampleRate} Hz, ${result.info.channels} channel(s)${applied.format === "raw_pcm" ? ", signed 16-bit little-endian PCM" : ""}.`,
          ];
          update(item.id, {
            status: "completed",
            progress: 100,
            outputBlob: result.blob,
            outputSizeBytes: result.blob.size,
            outputFileName,
            warnings,
          });
        } catch (err) {
          update(item.id, {
            status: abort.signal.aborted ? "cancelled" : "error",
            progress: 0,
            errorMessage: err instanceof Error ? err.message : String(err),
          });
          if (abort.signal.aborted) break;
        }
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
      controller.current = null;
    }
  }
  async function zipAll() {
    if (zipRef.current) return;
    zipRef.current = true;
    setZipBusy(true);
    setZipProgress(0);
    setError("");
    try {
      const items = queueRef.current.filter(
        (it) => it.status === "completed" && it.outputBlob,
      );
      const zip = new JSZip();
      const used = new Set<string>();
      for (const item of items)
        zip.file(uniqueName(item.outputFileName!, used), item.outputBlob!);
      if (Object.keys(zip.files).length !== items.length)
        throw new Error("Archive verification failed.");
      const blob = await zip.generateAsync({ type: "blob" }, (meta) =>
        setZipProgress(Math.round(meta.percent)),
      );
      saveBlob(blob, "AudioLab_Batch.zip");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setZipBusy(false);
      zipRef.current = false;
    }
  }
  return {
    queue,
    options,
    setOptions,
    busy,
    zipBusy,
    zipProgress,
    error,
    add,
    inspectTracks,
    process,
    zipAll,
    cancel: () => controller.current?.abort(),
    selectStream: (item: BatchQueueItem, audioStream: number) =>
      update(item.id, { options: { ...item.options, audioStream } }),
    remove: (id: string) =>
      setQueue((prev) => prev.filter((it) => it.id !== id)),
    clearCompleted: () =>
      setQueue((prev) => prev.filter((it) => it.status !== "completed")),
    clearQueue: () => setQueue([]),
  };
}
export type BatchQueue = ReturnType<typeof useBatchQueue>;

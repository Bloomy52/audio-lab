import { useEffect, useRef, useState } from "react";
import { ffmpegService } from "../services/ffmpegService";
import { prepareInWorker } from "../services/prepareService";
import type {
  AudioExportOptions,
  DynamicRangeCompressorConfig,
  LoadedAudioTrack,
} from "../types/audio";
import { defaultOptions } from "../utils/exportOptions";
import type { JobState } from "./useJobState";
import type { StudioPlayback } from "./useStudioPlayer";

const compressorDefault: DynamicRangeCompressorConfig = {
  enabled: false,
  thresholdDb: -18,
  ratio: 4,
  attackMs: 20,
  releaseMs: 250,
  makeupGainDb: 2,
};

export interface ExportResult {
  url: string;
  name: string;
  revision: string;
  warnings: string[];
  sampleRate: number;
  channels: number;
  /** Whether a browser can play the rendered file (raw PCM has no header). */
  playable: boolean;
}

/** Export settings, the rendered result, and the audition/export jobs. */
export function useStudioExport(
  track: LoadedAudioTrack | null,
  { start, end }: { start: number; end: number },
  job: JobState,
  { player, setLooping, setPrepared }: StudioPlayback,
) {
  const [options, setOptions] = useState<AudioExportOptions>(defaultOptions);
  const [compressor, setCompressor] = useState(compressorDefault);
  const [regionOnly, setRegionOnly] = useState(false);
  const [crossfade, setCrossfade] = useState(0);
  const [repeats, setRepeats] = useState(1);
  const [result, setResult] = useState<ExportResult | null>(null);
  const resultUrl = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    },
    [],
  );
  /** Changes whenever the result would differ, to flag stale output. */
  const revision = JSON.stringify({
    id: track?.id,
    start,
    end,
    options,
    compressor,
    regionOnly,
    crossfade,
    repeats,
  });
  const fadeFrames = track
    ? Math.min(
        Math.floor((crossfade * track.sampleRate) / 1000),
        Math.floor((end - start) / 2),
      )
    : 0;
  function clearResult() {
    setResult(null);
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
  }
  async function audition() {
    if (!track || !player.current || job.exportLock.current) return;
    job.exportLock.current = true;
    job.setExporting(true);
    job.setError("");
    const abort = new AbortController();
    job.exportController.current = abort;
    try {
      job.setStatus("Preparing crossfade audition…");
      const pcm = await prepareInWorker(
        track.audioBuffer,
        start,
        end,
        crossfade,
        1,
        abort.signal,
      );
      const ctx = new OfflineAudioContext(track.channels, 1, track.sampleRate);
      const buffer = await ctx.decodeAudioData(pcm.wav);
      if (abort.signal.aborted) return;
      player.current.loadBuffer(buffer);
      player.current.setLooping(true);
      setLooping(true);
      setPrepared(true);
      await player.current.play();
      job.setStatus(
        "Auditioning the prepared loop. DSP and normalization remain export-only.",
      );
    } catch (err) {
      job.setError(err instanceof Error ? err.message : String(err));
    } finally {
      job.exportLock.current = false;
      job.setExporting(false);
      job.exportController.current = null;
    }
  }
  async function exportAudio() {
    if (!track || job.exportLock.current || job.loading) return;
    job.exportLock.current = true;
    job.setExporting(true);
    job.setError("");
    job.setProgress(0);
    const abort = new AbortController();
    job.exportController.current = abort;
    const snapshot = revision;
    try {
      let bytes: Uint8Array;
      let ext: string;
      let bounds = { loopStartSample: start, loopEndSample: end };
      if (regionOnly) {
        job.setStatus("Preparing loop region…");
        const pcm = await prepareInWorker(
          track.audioBuffer,
          start,
          end,
          crossfade,
          repeats,
          abort.signal,
        );
        bytes = new Uint8Array(pcm.wav);
        ext = "wav";
        bounds = { loopStartSample: 0, loopEndSample: pcm.loopFrames };
      } else {
        bytes = new Uint8Array(await track.file.arrayBuffer());
        ext = track.file.name.split(".").pop() ?? "bin";
      }
      const out = await ffmpegService.transcodeAudio(
        bytes,
        ext,
        {
          ...options,
          audioStream: regionOnly ? 0 : options.audioStream,
          dynamicRangeCompressor: compressor,
        },
        undefined,
        (p, s) => {
          job.setProgress(p);
          job.setStatus(s);
        },
        bounds,
        abort.signal,
      );
      if (abort.signal.aborted) return;
      const url = URL.createObjectURL(out.blob);
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
      resultUrl.current = url;
      setResult({
        url,
        name: `${track.name.replace(/\.[^.]+$/, "")}${regionOnly ? `_loop_${repeats}x` : "_with_loop"}.${out.fileName.split(".").pop()}`,
        revision: snapshot,
        warnings: out.warnings,
        sampleRate: out.info.sampleRate,
        channels: out.info.channels,
        playable: options.format !== "raw_pcm",
      });
      job.setStatus(
        "Export complete. You can audition/download the rendered result below.",
      );
    } catch (err) {
      job.setError(
        abort.signal.aborted
          ? "Export cancelled. Previous output, if present, is unchanged."
          : err instanceof Error
            ? err.message
            : String(err),
      );
    } finally {
      job.exportLock.current = false;
      job.setExporting(false);
      job.exportController.current = null;
    }
  }
  return {
    options,
    setOptions,
    compressor,
    setCompressor,
    regionOnly,
    setRegionOnly,
    crossfade,
    setCrossfade,
    repeats,
    setRepeats,
    fadeFrames,
    result,
    resultIsStale: result !== null && result.revision !== revision,
    clearResult,
    audition,
    exportAudio,
  };
}
export type StudioExport = ReturnType<typeof useStudioExport>;

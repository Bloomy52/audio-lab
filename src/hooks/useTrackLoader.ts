import { useEffect, useRef } from "react";
import { decodeSource } from "../services/decodeSource";
import { ffmpegService } from "../services/ffmpegService";
import type { LoadedAudioTrack } from "../types/audio";
import { validateLoop } from "../utils/audioMetadata";
import { checkInputSize, checkPcmBudget } from "../utils/exportOptions";
import type { JobState } from "./useJobState";
import type { StudioPlayback } from "./useStudioPlayer";

/** Inspects and decodes a file. A newer load supersedes an older one. */
export function useTrackLoader(
  job: JobState,
  { player }: StudioPlayback,
  onLoaded: (track: LoadedAudioTrack, stream: number) => void,
) {
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  return async function load(file: File, stream = 0) {
    if (job.exportLock.current) return;
    job.loadController.current?.abort();
    const abort = new AbortController();
    job.loadController.current = abort;
    const token = ++generation.current;
    job.setLoading(true);
    job.setError("");
    player.current?.pause();
    try {
      checkInputSize(file.size);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const ext = file.name.split(".").pop() ?? "bin";
      const info = await ffmpegService.inspectAudio(
        bytes,
        ext,
        stream,
        abort.signal,
        (p, s) => {
          if (token === generation.current) {
            job.setProgress(p);
            job.setStatus(s);
          }
        },
      );
      checkPcmBudget(
        Math.ceil(info.duration * info.sampleRate),
        info.channels,
        3,
      );
      const buffer = await decodeSource(bytes, ext, info, stream, abort.signal);
      if (abort.signal.aborted || token !== generation.current) return;
      checkPcmBudget(buffer.length, buffer.numberOfChannels, 3);
      let detected = info.loop;
      if (detected) {
        try {
          validateLoop(detected, buffer.length);
        } catch (err) {
          info.warnings.push(String(err));
          detected = undefined;
        }
      }
      onLoaded(
        {
          id: crypto.randomUUID(),
          name: file.name,
          file,
          audioBuffer: buffer,
          duration: buffer.duration,
          sampleRate: buffer.sampleRate,
          channels: buffer.numberOfChannels,
          detectedLoop: detected,
          info: {
            ...info,
            frames: buffer.length,
            duration: buffer.duration,
            loop: detected,
          },
        },
        stream,
      );
      job.setStatus("Source loaded. Existing valid loop markers are retained.");
    } catch (err) {
      if (token === generation.current)
        job.setError(
          abort.signal.aborted
            ? "Load cancelled."
            : err instanceof Error
              ? err.message
              : String(err),
        );
    } finally {
      if (token === generation.current) job.setLoading(false);
    }
  };
}

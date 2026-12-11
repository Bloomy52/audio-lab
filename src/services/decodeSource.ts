import type { AudioInfo } from "../types/audio";
import { ffmpegService } from "./ffmpegService";

/**
 * Decodes in a source-rate context, not the output-device context. The first
 * stream tries the browser's decoder; everything else goes through FFmpeg.
 */
export async function decodeSource(
  bytes: Uint8Array,
  ext: string,
  info: AudioInfo,
  stream: number,
  signal: AbortSignal,
): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(info.channels, 1, info.sampleRate);
  if (stream === 0) {
    try {
      return await context.decodeAudioData(bytes.slice().buffer as ArrayBuffer);
    } catch {
      // Fall through to the local engine.
    }
  }
  const pcm = await ffmpegService.decodeAudio(bytes, ext, info, stream, signal);
  return context.decodeAudioData(pcm.buffer as ArrayBuffer);
}

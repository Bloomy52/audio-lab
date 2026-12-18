import { useEffect, useMemo, useState } from "react";
import { useJobState } from "../../hooks/useJobState";
import { useLoopBounds } from "../../hooks/useLoopBounds";
import { useSourcePreview } from "../../hooks/useSourcePreview";
import { useStudioExport } from "../../hooks/useStudioExport";
import { useStudioPlayer } from "../../hooks/useStudioPlayer";
import { useStudioShortcuts } from "../../hooks/useStudioShortcuts";
import { useToolEnabled } from "../../hooks/useTools";
import { useTrackLoader } from "../../hooks/useTrackLoader";
import { useLeaveWarning } from "../../hooks/usePageGuards";
import type { LoadedAudioTrack } from "../../types/audio";
import { FileDropzone } from "../common/FileDropzone";
import { ExportSettings } from "../ExportSettings";
import { StudioLayout } from "../layout/StudioLayout";
import { WaveformVisualizer } from "../waveform/WaveformVisualizer";
import { CompressorPanel } from "./CompressorPanel";
import { ConsoleMonitor } from "./ConsoleMonitor";
import { ExportContentPanel } from "./ExportContentPanel";
import { ExportResultPanel } from "./ExportResultPanel";
import { JobStatus } from "./JobStatus";
import { LevelMeter } from "./LevelMeter";
import { LoopPreview } from "./LoopPreview";
import { LoopBoundsPanel } from "./LoopBoundsPanel";
import { SamplerPads } from "./SamplerPads";
import { semitoneRate, sliceBounds, type SliceCount } from "./sampler";
import { SignalScope } from "./SignalScope";
import { TrackInfo } from "./TrackInfo";
import { TransportBar } from "./TransportBar";

/** Wires the studio's state (hooks) to its parts. Placement is StudioLayout. */
export function LoopStudio({ active = true }: { active?: boolean }) {
  const [track, setTrack] = useState<LoadedAudioTrack | null>(null);
  const job = useJobState();
  const playback = useStudioPlayer(active, job.setError);
  const bounds = useLoopBounds(track, job);
  const exporter = useStudioExport(track, bounds, job, playback);
  const { start, end } = bounds;
  useLeaveWarning(track !== null);
  const sourcePreview = useSourcePreview(
    playback,
    track,
    start,
    end,
    exporter.crossfade,
    exporter.repeats,
  );
  const meterOn = useToolEnabled("levelMeter");
  const previewOn = useToolEnabled("loopPreview");
  const padsOn = useToolEnabled("slicePads");
  const scopeOn = useToolEnabled("signalScope");
  const consoleOn = useToolEnabled("consoleMonitor");
  const [sliceCount, setSliceCount] = useState<SliceCount>(8);
  const [semitones, setSemitones] = useState(0);
  const [selectedPad, setSelectedPad] = useState<number | null>(null);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [hoverFrame, setHoverFrame] = useState<number | null>(null);
  const [lockLength, setLockLength] = useState(false);

  useEffect(() => {
    if (!consoleOn) {
      playback.changeDim(false);
      playback.changeMuted(false);
      playback.changeMonitorMode("stereo");
    }
  }, [consoleOn]);

  useEffect(() => {
    if (!scopeOn) {
      setHoverFrame(null);
      setLockLength(false);
    }
  }, [scopeOn]);

  useEffect(() => {
    if (!padsOn) {
      setSemitones(0);
      setActivePad(null);
      setSelectedPad(null);
      playback.changePlaybackRate(1);
    }
  }, [padsOn]);

  useEffect(() => {
    if (!playback.playing) setActivePad(null);
  }, [playback.playing]);

  const slices = useMemo(
    () => (track && padsOn ? sliceBounds(start, end, sliceCount) : []),
    [track, padsOn, start, end, sliceCount],
  );
  const waveformSlices = useMemo(
    () =>
      track && padsOn
        ? slices.map((s) => ({
            startSec: s.start / track.sampleRate,
            endSec: s.end / track.sampleRate,
          }))
        : undefined,
    [track, padsOn, slices],
  );

  function triggerPad(index: number, shiftKey = false) {
    if (!track || !slices[index] || job.busy) return;
    if (shiftKey && selectedPad !== null && slices[selectedPad]) {
      const a = Math.min(selectedPad, index);
      const b = Math.max(selectedPad, index);
      bounds.changeBounds(slices[a].start, slices[b].end);
      setSelectedPad(index);
      return;
    }
    setSelectedPad(index);
    setActivePad(index);
    sourcePreview();
    playback.playSlice(
      slices[index].start / track.sampleRate,
      slices[index].end / track.sampleRate,
    );
  }

  function changeSemitones(next: number) {
    setSemitones(next);
    playback.changePlaybackRate(semitoneRate(next));
  }

  function setLoopToPad() {
    if (selectedPad === null || !slices[selectedPad]) return;
    bounds.changeBounds(slices[selectedPad].start, slices[selectedPad].end);
    setSelectedPad(null);
    setActivePad(null);
  }

  useStudioShortcuts(active, playback, padsOn ? triggerPad : undefined);
  const load = useTrackLoader(job, playback, (loaded, stream) => {
    exporter.setOptions((v) => ({ ...v, audioStream: stream }));
    setTrack(loaded);
    setSelectedPad(null);
    setActivePad(null);
    setHoverFrame(null);
    bounds.reset(
      loaded.detectedLoop?.loopStartSample ?? 0,
      loaded.detectedLoop?.loopEndSample ?? loaded.audioBuffer.length,
    );
    exporter.clearResult();
  });

  function seekSource(seconds: number) {
    sourcePreview();
    playback.player.current?.seek(seconds);
  }

  return (
    <StudioLayout
      source={
        <FileDropzone
          buttonLabel={track ? "Load different file" : "Browse audio"}
          hint="Or drop a file here · 128 MiB input maximum · mono/stereo editing"
          inputLabel="Studio audio file"
          disabled={job.exporting}
          onFiles={([file]) => {
            if (file) void load(file);
          }}
        />
      }
      status={<JobStatus job={job} />}
      editor={
        track
          ? {
              trackInfo: (
                <TrackInfo
                  track={track}
                  selectedStream={exporter.options.audioStream ?? 0}
                  disabled={job.busy}
                  onSelectStream={(stream) => void load(track.file, stream)}
                />
              ),
              waveform: (
                <WaveformVisualizer
                  key={track.id}
                  audioBuffer={track.audioBuffer}
                  currentTimeSec={
                    playback.prepared
                      ? start / track.sampleRate +
                        (playback.time %
                          ((end - start - exporter.fadeFrames) /
                            track.sampleRate))
                      : playback.time
                  }
                  loopStartSec={start / track.sampleRate}
                  loopEndSec={end / track.sampleRate}
                  slices={waveformSlices}
                  activeSlice={activePad}
                  lockLength={scopeOn && lockLength}
                  onHoverFrame={scopeOn ? setHoverFrame : undefined}
                  onLoopChange={(a, b) =>
                    bounds.changeBounds(
                      Math.round(a * track.sampleRate),
                      Math.round(b * track.sampleRate),
                    )
                  }
                  onSeek={(t) => {
                    if (playback.prepared) sourcePreview();
                    playback.player.current?.seek(t);
                  }}
                />
              ),
              loopPreview: previewOn && (
                <LoopPreview
                  buffer={track.audioBuffer}
                  start={start}
                  end={end}
                />
              ),
              stageTools: (padsOn || scopeOn) && (
                <>
                  {padsOn && (
                    <SamplerPads
                      slices={slices}
                      sliceCount={sliceCount}
                      onSliceCountChange={(c) => {
                        setSliceCount(c);
                        setSelectedPad(null);
                        setActivePad(null);
                      }}
                      semitones={semitones}
                      onSemitonesChange={changeSemitones}
                      activePad={activePad}
                      selectedPad={selectedPad}
                      sampleRate={track.sampleRate}
                      disabled={job.busy}
                      onTriggerPad={triggerPad}
                      onSetLoopToPad={setLoopToPad}
                    />
                  )}
                  {scopeOn && (
                    <SignalScope
                      buffer={track.audioBuffer}
                      playback={playback}
                      start={start}
                      end={end}
                      hoverFrame={hoverFrame}
                      lockLength={lockLength}
                      onToggleLockLength={() => setLockLength((v) => !v)}
                    />
                  )}
                </>
              ),
              transport: (
                <TransportBar
                  playback={playback}
                  loop={{ start, end, sampleRate: track.sampleRate }}
                  meter={
                    meterOn && (
                      <LevelMeter
                        playback={playback}
                        channels={track.channels}
                      />
                    )
                  }
                  onRewind={() => seekSource(0)}
                  onJumpToLoopStart={() => seekSource(start / track.sampleRate)}
                />
              ),
              consoleMonitor: consoleOn && (
                <ConsoleMonitor
                  key={track.id}
                  playback={playback}
                  channels={track.channels}
                />
              ),
              loopBounds: (
                <LoopBoundsPanel
                  track={track}
                  bounds={bounds}
                  disabled={job.busy}
                />
              ),
              exportContent: (
                <ExportContentPanel
                  exporter={exporter}
                  loopFrames={end - start}
                  sampleRate={track.sampleRate}
                  disabled={job.busy}
                />
              ),
              compressor: (
                <CompressorPanel
                  value={exporter.compressor}
                  onChange={exporter.setCompressor}
                  disabled={job.busy}
                />
              ),
              outputSettings: (
                <ExportSettings
                  value={exporter.options}
                  onChange={exporter.setOptions}
                  disabled={job.busy}
                />
              ),
              exportButton: (
                <button
                  className="primary"
                  disabled={job.busy}
                  onClick={() => void exporter.exportAudio()}
                >
                  Export & convert audio
                </button>
              ),
              result: exporter.result && (
                <ExportResultPanel
                  result={exporter.result}
                  stale={exporter.resultIsStale}
                  showPreview={exporter.result.playable}
                />
              ),
            }
          : undefined
      }
    />
  );
}

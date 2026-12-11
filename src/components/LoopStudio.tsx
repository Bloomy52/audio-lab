import { useRef, useState } from "react";
import type { LoadedAudioTrack } from "../types/audio";
import { useJobState } from "../hooks/useJobState";
import { useLoopBounds } from "../hooks/useLoopBounds";
import { useSourcePreview } from "../hooks/useSourcePreview";
import { useStudioExport } from "../hooks/useStudioExport";
import { useStudioPlayer } from "../hooks/useStudioPlayer";
import { useStudioShortcuts } from "../hooks/useStudioShortcuts";
import { useTrackLoader } from "../hooks/useTrackLoader";
import { ExportSettings } from "./ExportSettings";
import { WaveformVisualizer } from "./waveform/WaveformVisualizer";
export function LoopStudio({ active = true }: { active?: boolean }) {
  const [track, setTrack] = useState<LoadedAudioTrack | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const job = useJobState();
  const { loading, exporting, progress, status, error, setError } = job;
  const { loadController, exportController } = job;
  const playback = useStudioPlayer(active, setError);
  const { player, playing, looping, setLooping } = playback;
  const { time, volume, changeVolume, prepared } = playback;
  const bounds = useLoopBounds(track, job);
  const { start, end, draftStart, draftEnd } = bounds;
  const { setDraftStart, setDraftEnd } = bounds;
  const { changeBounds, commitDraft, snap } = bounds;
  const exporter = useStudioExport(track, bounds, job, playback);
  const { options, setOptions, compressor, setCompressor } = exporter;
  const { regionOnly, setRegionOnly, crossfade, setCrossfade } = exporter;
  const { repeats, setRepeats, fadeFrames } = exporter;
  const { result, resultIsStale, audition, exportAudio } = exporter;
  const sourcePreview = useSourcePreview(
    playback,
    track,
    start,
    end,
    crossfade,
    repeats,
  );
  useStudioShortcuts(active, playback);
  const load = useTrackLoader(job, playback, (loaded, stream) => {
    setOptions((v) => ({ ...v, audioStream: stream }));
    setTrack(loaded);
    bounds.reset(
      loaded.detectedLoop?.loopStartSample ?? 0,
      loaded.detectedLoop?.loopEndSample ?? loaded.audioBuffer.length,
    );
    exporter.clearResult();
  });
  return (
    <section className="workspace" aria-labelledby="studio-heading">
      <h2 id="studio-heading">Loop & edit studio</h2>
      <p>
        Open audio, keep trusted loop markers, and export locally. Source files
        are never changed.
      </p>
      <div
        className="dropzone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files[0]) void load(e.dataTransfer.files[0]);
        }}
      >
        <button disabled={exporting} onClick={() => input.current?.click()}>
          {track ? "Load different file" : "Browse audio"}
        </button>
        <p>Or drop a file here · 128 MiB input maximum · mono/stereo editing</p>
        <input
          ref={input}
          type="file"
          hidden
          tabIndex={-1}
          aria-label="Studio audio file"
          accept="audio/*,.aif,.aiff,.flac,.m4a,.opus"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void load(file);
          }}
        />
      </div>
      <p role="status" aria-live="polite">
        {status}
      </p>
      {(loading || exporting) && (
        <div className="actions">
          <progress
            value={progress}
            max={100}
            aria-label="Audio job progress"
          />
          <button
            onClick={() => {
              loadController.current?.abort();
              exportController.current?.abort();
            }}
          >
            Cancel operation
          </button>
        </div>
      )}
      {error && (
        <pre className="error" role="alert">
          {error}
        </pre>
      )}
      {track && (
        <>
          <div className="panel">
            <h3 className="filename">{track.name}</h3>
            <p>
              {track.sampleRate.toLocaleString()} Hz ·{" "}
              {track.channels === 1 ? "Mono" : `${track.channels} channels`} ·{" "}
              {track.audioBuffer.length.toLocaleString()} frames ·{" "}
              {track.duration.toFixed(6)} s
            </p>
            {track.detectedLoop && (
              <p className="success">
                Imported {track.detectedLoop.source}: frames{" "}
                {track.detectedLoop.loopStartSample}–
                {track.detectedLoop.loopEndSample} (exclusive end).
              </p>
            )}
            {track.info.warnings.map((w, i) => (
              <p className="notice" key={i}>
                {w}
              </p>
            ))}
            {track.info.streams.length > 1 && (
              <label>
                Audio track
                <select
                  disabled={exporting || loading}
                  value={options.audioStream ?? 0}
                  onChange={(e) => {
                    const audioStream = Number(e.target.value);
                    void load(track.file, audioStream);
                  }}
                >
                  {track.info.streams.map((s) => (
                    <option key={s.index} value={s.index}>
                      {s.description}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <WaveformVisualizer
            key={track.id}
            audioBuffer={track.audioBuffer}
            currentTimeSec={
              prepared
                ? start / track.sampleRate +
                  (time % ((end - start - fadeFrames) / track.sampleRate))
                : time
            }
            loopStartSec={start / track.sampleRate}
            loopEndSec={end / track.sampleRate}
            onLoopChange={(a, b) =>
              changeBounds(
                Math.round(a * track.sampleRate),
                Math.round(b * track.sampleRate),
              )
            }
            onSeek={(t) => {
              if (prepared) sourcePreview();
              player.current?.seek(t);
            }}
          />
          <div className="panel actions">
            <button onClick={playback.togglePlay}>
              {playing ? "Pause" : "Play"}
            </button>
            <button
              onClick={() => {
                sourcePreview();
                player.current?.seek(0);
              }}
            >
              Rewind / source preview
            </button>
            <button
              onClick={() => {
                sourcePreview();
                player.current?.seek(start / track.sampleRate);
              }}
            >
              Jump to loop start
            </button>
            <button
              aria-pressed={looping}
              onClick={() => {
                setLooping(!looping);
              }}
            >
              Loop {looping ? "on" : "off"}
            </button>
            <label>
              Monitor volume
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => changeVolume(Number(e.target.value))}
              />
            </label>
            <span>
              {prepared ? "Prepared loop" : "Source"} · {time.toFixed(3)} s
            </span>
          </div>
          <fieldset disabled={loading || exporting} className="panel">
            <legend>Loop bounds (source frames, exclusive end)</legend>
            <div className="actions">
              <label>
                Loop start frame
                <input
                  type="number"
                  min={0}
                  max={end - 1}
                  step={1}
                  value={draftStart}
                  onChange={(e) => setDraftStart(e.target.value)}
                  onBlur={commitDraft}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitDraft();
                  }}
                />
              </label>
              <label>
                Loop end frame
                <input
                  type="number"
                  min={start + 1}
                  max={track.audioBuffer.length}
                  step={1}
                  value={draftEnd}
                  onChange={(e) => setDraftEnd(e.target.value)}
                  onBlur={commitDraft}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitDraft();
                  }}
                />
              </label>
              <button onClick={() => changeBounds(0, track.audioBuffer.length)}>
                Select full track
              </button>
            </div>
            <p>
              Start {(start / track.sampleRate).toFixed(6)} s · end{" "}
              {(end / track.sampleRate).toFixed(6)} s · length{" "}
              {((end - start) / track.sampleRate).toFixed(6)} s
            </p>
            <div className="actions">
              <button onClick={() => snap("start")}>Snap loop in</button>
              <button onClick={() => snap("end")}>Snap loop out</button>
              <button onClick={() => snap("both")}>Snap both</button>
              <button
                onClick={() => {
                  if (track.detectedLoop)
                    changeBounds(
                      track.detectedLoop.loopStartSample,
                      track.detectedLoop.loopEndSample,
                    );
                }}
                disabled={!track.detectedLoop}
              >
                Restore imported markers
              </button>
            </div>
            <p>
              Snapping adjusts channel-1 crossings and can change timing. It is
              optional; imported markers stay unchanged unless you edit them.
            </p>
          </fieldset>
          <fieldset disabled={loading || exporting} className="panel">
            <legend>Export content</legend>
            <label>
              Content
              <select
                value={regionOnly ? "region" : "whole"}
                onChange={(e) => setRegionOnly(e.target.value === "region")}
              >
                <option value="whole">
                  Whole track with selected loop markers (keeps intro/tail)
                </option>
                <option value="region">Loop region only</option>
              </select>
            </label>
            {regionOnly && (
              <>
                <label>
                  Overlap crossfade (ms)
                  <input
                    type="range"
                    min={0}
                    max={250}
                    step={1}
                    value={crossfade}
                    onChange={(e) => setCrossfade(Number(e.target.value))}
                  />
                  {crossfade} ms
                </label>
                <label>
                  Repeats
                  <select
                    value={repeats}
                    onChange={(e) => setRepeats(Number(e.target.value))}
                  >
                    {[1, 2, 4, 8].map((n) => (
                      <option key={n} value={n}>
                        {n}×
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  Overlap shortens each loop by {fadeFrames} frames. Export
                  length:{" "}
                  {(
                    ((end - start - fadeFrames) * repeats) /
                    track.sampleRate
                  ).toFixed(6)}{" "}
                  s. Embedded markers cover one repetition.
                </p>
                <button onClick={() => void audition()}>
                  Audition loop / crossfade
                </button>
              </>
            )}
          </fieldset>
          <fieldset disabled={loading || exporting} className="panel">
            <legend>Dynamic range compressor (export only)</legend>
            <label className="check">
              <input
                type="checkbox"
                checked={compressor.enabled}
                onChange={(e) =>
                  setCompressor((v) => ({ ...v, enabled: e.target.checked }))
                }
              />
              Enable compressor
            </label>
            {compressor.enabled && (
              <div className="actions">
                {(
                  [
                    ["Gentle master", -16, 2.5, 25, 200, 1.5],
                    ["Punchy beats", -14, 5, 40, 100, 2.5],
                    ["Voice clarity", -20, 4, 15, 150, 3],
                    ["Fast peaks", -3, 16, 5, 50, 0],
                  ] as const
                ).map(
                  ([
                    name,
                    thresholdDb,
                    ratio,
                    attackMs,
                    releaseMs,
                    makeupGainDb,
                  ]) => (
                    <button
                      key={name}
                      onClick={() =>
                        setCompressor({
                          enabled: true,
                          thresholdDb,
                          ratio,
                          attackMs,
                          releaseMs,
                          makeupGainDb,
                        })
                      }
                    >
                      {name}
                    </button>
                  ),
                )}
              </div>
            )}
            {compressor.enabled && (
              <div className="control-grid">
                {(
                  [
                    {
                      key: "thresholdDb",
                      label: "Threshold (dB)",
                      min: -40,
                      max: 0,
                      step: 1,
                    },
                    {
                      key: "ratio",
                      label: "Ratio",
                      min: 1,
                      max: 20,
                      step: 0.5,
                    },
                    {
                      key: "attackMs",
                      label: "Attack (ms)",
                      min: 1,
                      max: 100,
                      step: 1,
                    },
                    {
                      key: "releaseMs",
                      label: "Release (ms)",
                      min: 10,
                      max: 1000,
                      step: 10,
                    },
                    {
                      key: "makeupGainDb",
                      label: "Makeup gain (dB)",
                      min: 0,
                      max: 12,
                      step: 0.5,
                    },
                  ] as const
                ).map((c) => (
                  <label key={c.key}>
                    {c.label}: {compressor[c.key]}
                    <input
                      type="range"
                      min={c.min}
                      max={c.max}
                      step={c.step}
                      value={compressor[c.key]}
                      onChange={(e) =>
                        setCompressor((v) => ({
                          ...v,
                          [c.key]: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            )}
            <p>
              Listen to the rendered output below to check DSP/normalization.
              They do not change source playback.
            </p>
          </fieldset>
          <ExportSettings
            value={options}
            onChange={setOptions}
            disabled={loading || exporting}
          />
          <button
            disabled={loading || exporting}
            onClick={() => void exportAudio()}
          >
            Export & convert audio
          </button>
          {result && (
            <div className="panel">
              <h3>
                {resultIsStale
                  ? "Previous rendered output — settings have changed"
                  : "Rendered output ready"}
              </h3>
              <p className="filename">{result.name}</p>
              <p>
                {result.sampleRate} Hz · {result.channels} channel(s)
              </p>
              {result.warnings.map((w, i) => (
                <p className="notice" key={i}>
                  {w}
                </p>
              ))}
              <a className="button" href={result.url} download={result.name}>
                Download rendered file
              </a>
              {options.format !== "raw_pcm" && (
                <>
                  <audio
                    controls
                    src={result.url}
                    aria-label="Rendered output preview"
                  />
                  <p>
                    Browser playback support varies by format. The download
                    remains available if this player cannot decode it.
                  </p>
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

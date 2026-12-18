import type { ReactNode } from "react";
import { InspectorTabs } from "./InspectorTabs";

export interface StudioEditorSlots {
  trackInfo: ReactNode;
  waveform: ReactNode;
  /** Optional loop preview, shown under the waveform. */
  loopPreview?: ReactNode;
  /** Optional theme tools shown under the waveform (pads, signal scope). */
  stageTools?: ReactNode;
  transport: ReactNode;
  /** Optional console monitor section shown with the transport bar. */
  consoleMonitor?: ReactNode;
  loopBounds: ReactNode;
  exportContent: ReactNode;
  compressor: ReactNode;
  outputSettings: ReactNode;
  exportButton: ReactNode;
  result: ReactNode;
}

/**
 * Placement of the studio's parts. To rearrange the studio, edit this file and
 * styles/layout.css; the components themselves don't need to change.
 *
 * Wide screens: the stage (track, waveform) and transport on the left, the
 * inspector on the right with the export dock pinned to its bottom, so status,
 * progress, Export and the result sit together. Narrow screens stack these.
 */
export function StudioLayout({
  source,
  status,
  editor,
}: {
  source: ReactNode;
  status: ReactNode;
  /** Absent until a file is loaded. */
  editor?: StudioEditorSlots;
}) {
  return (
    <section
      className={`workspace studio ${editor ? "has-editor" : "is-empty"}`}
      aria-labelledby="studio-heading"
    >
      <h2 id="studio-heading" className="visually-hidden">
        Loop & edit studio
      </h2>
      {editor ? (
        <>
          <div className="stage">
            <div className="stage-head">
              {editor.trackInfo}
              <div className="stage-source">{source}</div>
            </div>
            {editor.waveform}
            {editor.loopPreview}
            {editor.stageTools}
          </div>
          <div className="transport-area">
            {editor.transport}
            {editor.consoleMonitor}
          </div>
          <div className="inspector">
            <InspectorTabs
              tabs={[
                {
                  id: "loop",
                  label: "Loop",
                  content: (
                    <>
                      {editor.loopBounds}
                      {editor.exportContent}
                    </>
                  ),
                },
                { id: "effects", label: "Effects", content: editor.compressor },
                {
                  id: "output",
                  label: "Output",
                  content: editor.outputSettings,
                },
              ]}
            />
            <div className="dock">
              {status}
              {editor.exportButton}
              {editor.result}
            </div>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <p className="lead">
            Open audio, keep trusted loop markers, and export locally. Source
            files are never changed.
          </p>
          {source}
          {status}
        </div>
      )}
    </section>
  );
}

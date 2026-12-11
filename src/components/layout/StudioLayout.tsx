import type { ReactNode } from "react";

export interface StudioEditorSlots {
  trackInfo: ReactNode;
  waveform: ReactNode;
  transport: ReactNode;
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
    <section className="workspace" aria-labelledby="studio-heading">
      <h2 id="studio-heading">Loop & edit studio</h2>
      <p>
        Open audio, keep trusted loop markers, and export locally. Source files
        are never changed.
      </p>
      {source}
      {status}
      {editor && (
        <>
          {editor.trackInfo}
          {editor.waveform}
          {editor.transport}
          {editor.loopBounds}
          {editor.exportContent}
          {editor.compressor}
          {editor.outputSettings}
          {editor.exportButton}
          {editor.result}
        </>
      )}
    </section>
  );
}

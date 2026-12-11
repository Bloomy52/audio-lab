import type { ReactNode } from "react";

/** Placement of the batch converter's parts. */
export function BatchLayout({
  source,
  outputSettings,
  actions,
  status,
  queue,
}: {
  source: ReactNode;
  outputSettings: ReactNode;
  actions: ReactNode;
  status: ReactNode;
  queue: ReactNode;
}) {
  return (
    <section className="workspace" aria-labelledby="batch-heading">
      <h2 id="batch-heading">Batch converter</h2>
      <p>
        Files stay in this browser. A batch uses the settings below; adding
        files is paused while it runs.
      </p>
      {source}
      {outputSettings}
      {actions}
      {status}
      {queue}
    </section>
  );
}

import type { ReactNode } from "react";

/**
 * Placement of the batch converter's parts: files and the queue on the left,
 * output settings on the right with the queue actions pinned below them.
 */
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
    <section className="workspace batch" aria-labelledby="batch-heading">
      <h2 id="batch-heading" className="visually-hidden">
        Batch converter
      </h2>
      <div className="batch-main">
        {source}
        {queue}
      </div>
      <div className="inspector">
        <div className="inspector-body">{outputSettings}</div>
        <div className="dock">
          {status}
          {actions}
        </div>
      </div>
    </section>
  );
}

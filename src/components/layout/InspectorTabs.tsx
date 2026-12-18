import { useId, useRef, useState, type ReactNode } from "react";

export interface InspectorTab {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * Tabs for the inspector column. Inactive panels stay mounted (hidden) so
 * their state survives switching. Arrow keys, Home and End move between tabs.
 */
export function InspectorTabs({ tabs }: { tabs: InspectorTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const base = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const select = (index: number) => {
    const tab = tabs[(index + tabs.length) % tabs.length];
    setActive(tab.id);
    buttons.current[tabs.indexOf(tab)]?.focus();
  };
  return (
    <>
      <div className="inspector-tabs" role="tablist" aria-label="Inspector">
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            role="tab"
            id={`${base}-${tab.id}-tab`}
            aria-controls={`${base}-${tab.id}-panel`}
            aria-selected={active === tab.id}
            tabIndex={active === tab.id ? 0 : -1}
            onClick={() => setActive(tab.id)}
            onKeyDown={(e) => {
              const moves: Record<string, number> = {
                ArrowRight: i + 1,
                ArrowLeft: i - 1,
                Home: 0,
                End: tabs.length - 1,
              };
              if (e.key in moves) {
                e.preventDefault();
                select(moves[e.key]);
              }
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${base}-${tab.id}-panel`}
          aria-labelledby={`${base}-${tab.id}-tab`}
          className="inspector-body"
          hidden={active !== tab.id}
          tabIndex={0}
        >
          {tab.content}
        </div>
      ))}
    </>
  );
}

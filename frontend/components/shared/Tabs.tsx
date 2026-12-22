"use client";

import { useId, useRef, type ReactNode } from "react";

export type TabDefinition = { key: string; label: string; content: ReactNode };

/** Accessible tab strip (role=tablist, aria-selected, keyboard arrows). */
export default function Tabs({
  tabs,
  active,
  onChange,
  label,
}: {
  tabs: TabDefinition[];
  active: string;
  onChange: (key: string) => void;
  label: string;
}) {
  const baseId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  return (
    <div className="poster-tabs">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={(event) => {
          const index = tabs.findIndex((t) => t.key === active);
          const next =
            event.key === "ArrowRight"
              ? (index + 1) % tabs.length
              : event.key === "ArrowLeft"
                ? (index - 1 + tabs.length) % tabs.length
                : event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? tabs.length - 1
                    : -1;
          if (next < 0) return;
          event.preventDefault();
          onChange(tabs[next].key);
          buttons.current[next]?.focus();
        }}
      >
        {tabs.map((tab, index) => {
          const isActive = tab.key === active;
          return (
            <button
              key={tab.key}
              ref={(node) => {
                buttons.current[index] = node;
              }}
              role="tab"
              id={`${baseId}-tab-${tab.key}`}
              aria-selected={isActive}
              aria-controls={isActive ? `${baseId}-panel-${tab.key}` : undefined}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(tab.key)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${baseId}-panel-${active}`}
        aria-labelledby={`${baseId}-tab-${active}`}
      >
        {tabs.find((t) => t.key === active)?.content}
      </div>
    </div>
  );
}

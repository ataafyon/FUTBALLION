"use client";

// Maç raporu sekmeleri (Olaylar / Analiz). Bütün paneller sayfada durur; seçili olmayan gizlenir.
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

export interface ReportTab {
  id: string;
  label: string;
  content: ReactNode;
}

export function ReportTabs({ tabs, label }: { tabs: readonly ReportTab[]; label: string }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const prefix = useId();

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length]!;
    setActive(next.id);
    document.getElementById(`${prefix}-tab-${next.id}`)?.focus();
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={label} className="flex gap-2">
        {tabs.map((tab, index) => {
          const selected = tab.id === active;
          return (
            <button key={tab.id} id={`${prefix}-tab-${tab.id}`} type="button" role="tab"
              aria-selected={selected} aria-controls={`${prefix}-panel-${tab.id}`} tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)} onKeyDown={(event) => onKeyDown(event, index)}
              className={`min-h-11 rounded-lg border border-brand-green px-4 py-2 text-sm font-bold text-brand-silver ${selected
                ? "bg-brand-green" : "bg-brand-charcoal hover:bg-brand-green/30"}`}>
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} id={`${prefix}-panel-${tab.id}`} role="tabpanel"
          aria-labelledby={`${prefix}-tab-${tab.id}`} hidden={tab.id !== active}>
          {tab.content}
        </div>
      ))}
    </div>
  );
}

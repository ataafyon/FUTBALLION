"use client";

import { useSyncExternalStore } from "react";
import type { ViewingMode } from "./lib/summary-playback";

const key = "futballion-viewing-mode";
const listeners = new Set<() => void>();
let sessionMode: ViewingMode | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readMode(): ViewingMode {
  try {
    const saved = sessionMode ?? localStorage.getItem(key);
    if (saved === "highlights" || saved === "goals") return saved;
  } catch {
    // Depolama kapalıysa varsayılan mod kullanılır.
  }
  return "full";
}

export function ViewingModeControl({ mode, onChange }: { mode: ViewingMode; onChange: (mode: ViewingMode) => void }) {
  return (
    <label className="flex items-center gap-2 font-display">
      İzleme modu
      <select className="rounded-lg bg-brand-deep p-1.5 text-brand-silver" value={mode}
        onChange={({ currentTarget }) => onChange(currentTarget.value as ViewingMode)}>
        <option value="full">Tam maç</option>
        <option value="highlights">Önemli anlar</option>
        <option value="goals">Sadece goller</option>
      </select>
    </label>
  );
}

export function useViewingMode() {
  const mode = useSyncExternalStore(subscribe, readMode, (): ViewingMode => "full");
  return [mode, (next: ViewingMode) => {
    try {
      localStorage.setItem(key, next);
      sessionMode = undefined;
    } catch {
      sessionMode = next;
    }
    listeners.forEach((listener) => listener());
  }] as const;
}

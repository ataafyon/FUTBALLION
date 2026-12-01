"use client";

import type { CameraMode } from "./camera-path";

const MODES: ReadonlyArray<{ mode: CameraMode; label: string }> = [
  { mode: "broadcast", label: "Yayın" },
  { mode: "overhead", label: "Kuş bakışı" },
  { mode: "tactical", label: "Taktik" },
  { mode: "behind-goal", label: "Kale arkası" },
  { mode: "cinematic", label: "Sinematik" },
];

export function CameraModeSelector({ mode, onChange }: {
  mode: CameraMode;
  onChange: (mode: CameraMode) => void;
}) {
  return (
    <div role="group" aria-label="Kamera açısı" className="flex flex-wrap gap-2">
      {MODES.map((option) => (
        <button
          key={option.mode}
          type="button"
          aria-pressed={mode === option.mode}
          onClick={() => onChange(option.mode)}
          className={`min-h-11 rounded-lg px-3 font-display ${mode === option.mode
            ? "bg-brand-lime text-brand-charcoal"
            : "bg-brand-deep text-brand-silver"}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

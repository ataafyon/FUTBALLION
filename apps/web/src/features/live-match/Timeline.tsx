// Zaman çubuğu ve olay işaretleri (GÖR-29). İşaretler yalnızca oynatma sınırına kadar görünür.
import type { RefObject } from "react";
import type { MatchScript } from "@futballion/match-script";
import { MARKER_LABELS, markerTarget, timelineMarkers, type MarkerKind } from "./lib/timeline";

// Marka paletinde sarı/kırmızı yok: kartlar simgeyle, gol lime, şut gümüş noktayla gösterilir.
function MarkerIcon({ kind }: { kind: MarkerKind }) {
  if (kind === "yellow" || kind === "red") return <span aria-hidden="true" className="text-[11px] leading-none">{MARKER_LABELS[kind].icon}</span>;
  return <span aria-hidden="true" className={kind === "goal"
    ? "block h-3.5 w-3.5 rounded-full bg-brand-lime ring-2 ring-brand-charcoal"
    : "block h-1.5 w-1.5 rounded-full bg-brand-silver/70"} />;
}

export function Timeline({ script, limit, disabled, valueText, scrubber, onSeek }: {
  script: Pick<MatchScript, "actions">;
  limit: number;
  disabled: boolean;
  valueText: string;
  scrubber: RefObject<HTMLInputElement | null>;
  onSeek: (position: number) => void;
}) {
  const markers = timelineMarkers(script, limit);
  return (
    <div className="relative min-w-14 flex-1 pt-5 sm:min-w-20">
      <ol aria-label="Maç olayları işaretleri" className="pointer-events-none absolute inset-x-2 top-0 h-5">
        {markers.map((marker) => (
          <li key={marker.id} className="absolute top-0" style={{ left: `${marker.left}%` }}>
            <button type="button" data-marker={marker.kind} disabled={disabled}
              aria-label={`${marker.label} (3 sn öncesinden izle)`} title={marker.label}
              onClick={() => onSeek(markerTarget(marker.t))}
              className="pointer-events-auto -ml-3 flex h-6 w-6 items-center justify-center rounded focus-visible:outline-2 focus-visible:outline-brand-lime disabled:cursor-default">
              <MarkerIcon kind={marker.kind} />
              <span className="sr-only">{MARKER_LABELS[marker.kind].label}</span>
            </button>
          </li>
        ))}
      </ol>
      <input
        type="range"
        aria-label="Oynatma konumu"
        aria-valuetext={valueText}
        className="min-h-11 w-full accent-brand-lime"
        min={0}
        max={limit}
        ref={scrubber}
        defaultValue={0}
        disabled={disabled || limit === 0}
        onChange={(event) => onSeek(event.currentTarget.valueAsNumber)}
      />
    </div>
  );
}

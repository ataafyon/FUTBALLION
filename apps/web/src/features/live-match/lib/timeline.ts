// Oynatma kontrolleri (GÖR-29): zaman çubuğu işaretleri, önemli ana atlama, klavye. Saf ve testli.
// Kural: canlı maçta yalnızca yayınlanmış kısım (oynatma sınırı) gösterilir; spoiler yok.
import type { MatchScript, ScriptAction } from "@futballion/match-script";
import { minuteLabel } from "./scoreboard";

/** İşarete tıklanınca veya önemli ana atlanınca o anın bu kadar öncesine gidilir. */
export const MARKER_LEAD_MS = 3000;
export const REWIND_MS = 10_000;
export const ARROW_STEP_MS = 5000;

export type MarkerKind = "goal" | "yellow" | "red" | "shot";

const MARKER_KINDS: Partial<Record<ScriptAction["kind"], MarkerKind>> = {
  goal: "goal",
  yellow_card: "yellow",
  red_card: "red",
  shot: "shot",
  header: "shot",
};

export const MARKER_LABELS: Record<MarkerKind, { icon: string; label: string }> = {
  goal: { icon: "⚽", label: "Gol" },
  yellow: { icon: "🟨", label: "Sarı kart" },
  red: { icon: "🟥", label: "Kırmızı kart" },
  shot: { icon: "•", label: "Şut" },
};

export interface TimelineMarker {
  id: string;
  t: number;
  kind: MarkerKind;
  minute: number;
  /** Çubuk üzerindeki yer, yüzde (0–100). Çubuğun sonu oynatma sınırıdır (canlıda yayınlanan kısım). */
  left: number;
  label: string;
}

/** Oynatma sınırına kadar olan goller, kartlar ve şutlar (kafa vuruşu dahil). */
export function timelineMarkers(script: Pick<MatchScript, "actions">, limit: number): TimelineMarker[] {
  if (!(limit > 0)) return [];
  return script.actions.flatMap((action) => {
    const kind = MARKER_KINDS[action.kind];
    if (!kind || action.t > limit) return [];
    return [{
      id: action.id, t: action.t, kind, minute: action.minute,
      left: Math.min(100, Math.max(0, (action.t / limit) * 100)),
      label: `${minuteLabel(action.minute)} ${MARKER_LABELS[kind].label}`,
    }];
  });
}

/** İşarete tıklayınca gidilecek konum: o anın 3 sn öncesi. */
export function markerTarget(t: number): number {
  return Math.max(0, t - MARKER_LEAD_MS);
}

export function rewindTarget(position: number): number {
  return Math.max(0, position - REWIND_MS);
}

/**
 * Önemli anlar: art arda gelen önemli eylemlerin (highlight) ilk eylemi. Böylece bir atağın şut, kurtarış
 * ve korner eylemleri tek an sayılır. Senaryoda hiç önemli eylem yoksa goller ve kartlar kullanılır.
 */
export function importantMoments(script: Pick<MatchScript, "actions">): ScriptAction[] {
  const starts = script.actions.filter((action, index) => action.highlight && !script.actions[index - 1]?.highlight);
  if (starts.length) return starts;
  return script.actions.filter(({ kind }) => kind === "goal" || kind === "yellow_card" || kind === "red_card");
}

/**
 * "Sonraki önemli an": şu anki konumdan sonraki ilk önemli anın t − 3 sn'si. Oynatma sınırını
 * aşamaz (canlı maçta yayının önüne geçilmez). Yoksa null.
 */
export function nextMomentTarget(script: Pick<MatchScript, "actions">, position: number, limit: number): number | null {
  const next = importantMoments(script).find(({ t }) => markerTarget(t) > position);
  if (!next || next.t > limit) return null;
  return markerTarget(next.t);
}

export type KeyCommand = "toggle" | "back" | "forward" | "next" | "fullscreen";

type KeyTarget = { tagName?: string; isContentEditable?: boolean } | null;

/**
 * Klavye kısayolu: Boşluk oynat/durdur, ←/→ 5 sn, N sonraki önemli an, F tam ekran.
 * Giriş alanı odaktayken hiçbiri çalışmaz. Düğme veya bağlantı odaktayken boşluk ve oklar
 * tarayıcının kendi işine bırakılır (aksi halde düğme iki kez tetiklenir).
 */
export function keyCommand(event: {
  key: string; target: KeyTarget; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; repeat?: boolean;
}): KeyCommand | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  const tag = event.target?.tagName?.toUpperCase();
  if (event.target?.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return null;
  const onControl = tag === "BUTTON" || tag === "A" || tag === "SUMMARY";
  switch (event.key) {
    case " ":
    case "Spacebar":
      return onControl || event.repeat ? null : "toggle";
    case "ArrowLeft":
      return onControl ? null : "back";
    case "ArrowRight":
      return onControl ? null : "forward";
    case "n":
    case "N":
      return event.repeat ? null : "next";
    case "f":
    case "F":
      return event.repeat ? null : "fullscreen";
    default:
      return null;
  }
}

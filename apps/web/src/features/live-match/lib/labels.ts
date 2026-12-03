// 3D maçta oyuncuları tanıma (GÖR-24): kimin etiketi görünür, metin, üst üste binmeme. Saf ve testli.
import type { MatchScript, PitchPoint, ScriptAction, ScriptPlayer, Side } from "@futballion/match-script";

export type LabelMode = "off" | "holder" | "all";

export const LABEL_MODES: { value: LabelMode; label: string }[] = [
  { value: "off", label: "Kapalı" },
  { value: "holder", label: "Top sahibi" },
  { value: "all", label: "Herkes" },
];

export const DEFAULT_LABEL_MODE: LabelMode = "holder";

export function parseLabelMode(value: unknown): LabelMode {
  return LABEL_MODES.some((mode) => mode.value === value) ? value as LabelMode : DEFAULT_LABEL_MODE;
}

/** "#9 Yılmaz" — metin script.players'ın numarası ve adından gelir. */
export function labelText(player: Pick<ScriptPlayer, "number" | "name">): string {
  return `#${player.number} ${player.name}`;
}

const SHOT_KINDS = new Set<ScriptAction["kind"]>(["shot", "header", "penalty"]);
const OUTCOME_KINDS = new Set<ScriptAction["kind"]>(["goal", "miss", "penalty_missed"]);
const CARD_KINDS = new Set<ScriptAction["kind"]>(["yellow_card", "red_card"]);

function keeperAgainst(script: Pick<MatchScript, "players">, side: Side | null) {
  return script.players.find((player) => player.role === "GK" && player.side !== side)?.id;
}

function previousShooter(script: Pick<MatchScript, "actions">, action: ScriptAction) {
  const index = script.actions.indexOf(action);
  for (let i = index - 1; i >= 0 && i >= index - 3; i--) {
    const previous = script.actions[i]!;
    if (SHOT_KINDS.has(previous.kind)) return previous.actor;
  }
  return undefined;
}

/**
 * Önemli anlarda her zaman görünen etiketler: şut/kafa/penaltı/gol/aut → şutçu ve karşı kaleci;
 * kurtarış → şutçu ve kaleci; kart → kartı gören. Önemli an değilse null.
 */
export function importantLabels(script: Pick<MatchScript, "players" | "actions">, action: ScriptAction): string[] | null {
  if (SHOT_KINDS.has(action.kind) || OUTCOME_KINDS.has(action.kind)) {
    return unique([action.actor, keeperAgainst(script, action.side)]);
  }
  if (action.kind === "save") return unique([previousShooter(script, action), action.actor]);
  if (CARD_KINDS.has(action.kind)) return unique([action.actor]);
  return null;
}

function unique(ids: readonly (string | undefined)[]): string[] {
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}

/**
 * Görünecek etiketler. "Top sahibi" modunda her an en çok 2 oyuncu: eylemi yapan ve top sahibi;
 * önemli anlarda şutçu ve kaleci (ya da kartı gören).
 */
export function selectLabels(
  script: Pick<MatchScript, "players" | "actions">,
  activeAction: ScriptAction | undefined,
  holderId: string | undefined,
  mode: LabelMode,
): string[] {
  if (mode === "off") return [];
  if (mode === "all") return script.players.map(({ id }) => id);
  const important = activeAction ? importantLabels(script, activeAction) : null;
  return (important ?? unique([activeAction?.actor, holderId])).slice(0, 2);
}

/** Top sahibi: topa en yakın oyuncu; top yerdeyse (1 m altı) ve 1,5 m içindeyse. */
export function nearestHolder(ball: PitchPoint & { z: number }, players: Record<string, PitchPoint>): string | undefined {
  if (ball.z > 1) return undefined;
  let best: string | undefined;
  let bestDistance = 1.5;
  for (const [id, point] of Object.entries(players)) {
    const distance = Math.hypot(point.x - ball.x, point.y - ball.y);
    if (distance <= bestDistance) {
      best = id;
      bestDistance = distance;
    }
  }
  return best;
}

export const LABEL_HEIGHT = 2.4;
const LABEL_STEP = 0.6;
const LABEL_NEAR = 2.2;

/**
 * Etiket yükseklikleri (metre): birbirine yakın oyuncuların etiketleri üst üste binmesin diye
 * sıradaki etiket bir adım yukarı alınır. Aynı girdiler hep aynı sonucu verir.
 */
export function labelHeights(points: readonly PitchPoint[]): number[] {
  const placed: { point: PitchPoint; height: number }[] = [];
  return points.map((point) => {
    let height = LABEL_HEIGHT;
    while (placed.some((other) => Math.abs(other.height - height) < LABEL_STEP / 2
      && Math.hypot(other.point.x - point.x, other.point.y - point.y) < LABEL_NEAR)) {
      height += LABEL_STEP;
    }
    placed.push({ point, height });
    return height;
  });
}

export const LABEL_WIDTH = 100;
export const LABEL_ROW = 18;

/** Etiketi sahada tutar ve dolu satırları atlar. */
export function placeLabel(anchor: PitchPoint, viewport: { width: number; height: number }, occupied: readonly PitchPoint[]): PitchPoint {
  const x = Math.round(Math.max(0, Math.min(viewport.width - LABEL_WIDTH, anchor.x - LABEL_WIDTH / 2)));
  const bottom = Math.max(0, Math.floor(viewport.height) - LABEL_ROW);
  const preferred = Math.round(Math.max(0, Math.min(bottom, anchor.y - LABEL_ROW)));
  const free = (left: number, top: number) => occupied.every((other) =>
    Math.abs(other.x - left) >= LABEL_WIDTH || Math.abs(other.y - top) >= LABEL_ROW);
  if (free(x, preferred)) return { x, y: preferred };
  for (let offset = 1; offset <= occupied.length; offset++) {
    const above = preferred - offset * LABEL_ROW;
    const below = preferred + offset * LABEL_ROW;
    if (above >= 0 && free(x, above)) return { x, y: above };
    if (below <= bottom && free(x, below)) return { x, y: below };
  }
  for (let left = 0; left <= viewport.width - LABEL_WIDTH; left += LABEL_WIDTH) {
    for (let top = 0; top <= bottom; top += LABEL_ROW) {
      if (free(left, top)) return { x: left, y: top };
    }
  }
  return { x, y: preferred };
}

// GEL-09 (#312): kayıtlı spiker kesitleri (saf, testli).
// Kesitler `public/audio/commentary/` altında. Ad OKUNMAZ; oyuncu adı yalnızca altyazıda kalır.
// Kesit yoksa veya yüklenemezse tarayıcının konuşma sentezine (altyazı metni) dönülür.
import type { ScriptAction } from "@futballion/match-script";

export const COMMENTARY_DIR = "/audio/commentary/";

export type CommentaryCue =
  | "goal" | "save" | "shot" | "miss" | "foul" | "yellow_card" | "red_card" | "corner"
  | "free_kick" | "penalty" | "offside" | "kickoff" | "half_time" | "full_time";

/** Eylemin spiker kesiti türü. Pas, top sürme gibi sıradan anlarda kesit yok. */
export function commentaryCue(kind: ScriptAction["kind"]): CommentaryCue | undefined {
  switch (kind) {
    case "goal": case "save": case "shot": case "miss": case "foul": case "yellow_card": case "red_card":
    case "corner": case "free_kick": case "penalty": case "offside": case "kickoff": case "half_time": case "full_time":
      return kind;
    case "header":
      return "shot";
    case "penalty_missed":
      return "miss";
  }
}

/**
 * Tür başına 3–6 kısa kesit (dosya adı). Ekip kaydedip `public/audio/commentary/` altına ekledikçe
 * buraya yazılır (o klasördeki README'ye bak). Liste boşken spiker konuşma sentezini kullanır.
 */
export const COMMENTARY_CLIPS: Partial<Record<CommentaryCue, readonly string[]>> = {};

function hash(text: string): number {
  let value = 0x811c9dc5;
  for (const char of text) value = Math.imul(value ^ char.codePointAt(0)!, 0x01000193) >>> 0;
  return value;
}

/**
 * Belirlenimli kesit seçimi: aynı maç (seed) ve eylem için hep aynı dosya.
 * Aynı tür art arda geldiğinde önceki kesit tekrar çalmaz.
 */
export function pickClip(clips: readonly string[] | undefined, seed: string, actionId: string, previous?: string): string | undefined {
  if (!clips?.length) return undefined;
  let index = hash(`${seed}|${actionId}`) % clips.length;
  if (clips.length > 1 && clips[index] === previous) index = (index + 1) % clips.length;
  return clips[index];
}

export type CommentaryPlan = { type: "clip"; url: string; cue: CommentaryCue; file: string } | { type: "speech"; text: string };

/**
 * Bu eylemde spiker ne yapacak? Ses kapalıysa hiçbir şey: hiçbir ses dosyası İNDİRİLMEZ.
 * `previous`: türe göre son çalınan kesit.
 */
export function planCommentary(input: {
  audible: boolean;
  action: Pick<ScriptAction, "id" | "kind" | "commentary">;
  seed: string;
  previous: Partial<Record<CommentaryCue, string>>;
  clips?: Partial<Record<CommentaryCue, readonly string[]>>;
  clipsFailed?: boolean;
}): CommentaryPlan | null {
  if (!input.audible) return null;
  const cue = commentaryCue(input.action.kind);
  const file = cue && !input.clipsFailed
    ? pickClip((input.clips ?? COMMENTARY_CLIPS)[cue], input.seed, input.action.id, input.previous[cue])
    : undefined;
  if (cue && file) return { type: "clip", url: COMMENTARY_DIR + file, cue, file };
  return input.action.commentary ? { type: "speech", text: input.action.commentary } : null;
}

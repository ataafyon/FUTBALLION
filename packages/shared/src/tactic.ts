// Taktik (GAME_DESIGN §9). Şimdilik seviye 1–2; oyuncu talimatları,
// duran toplar ve maç planı sonraki kartlarda eklenecek.

export type Formation = "4-4-2" | "4-3-3" | "4-2-3-1" | "3-5-2" | "5-3-2" | "4-5-1" | "3-4-3";

export const FORMATIONS: readonly Formation[] = [
  "4-4-2",
  "4-3-3",
  "4-2-3-1",
  "3-5-2",
  "5-3-2",
  "4-5-1",
  "3-4-3",
];

export type PlayStyle = "attacking" | "balanced" | "defensive";
export type Intensity = "low" | "medium" | "high";
export type PassingStyle = "short" | "mixed" | "long";

export interface TeamInstructions {
  style: PlayStyle;
  pressing: Intensity;
  tempo: Intensity;
  /** Savunma hattı yüksekliği. */
  defensiveLine: Intensity;
  passing: PassingStyle;
}

export interface Tactic {
  clubId: string;
  formation: Formation;
  /** 11 oyuncu id'si; sıra, dizilişteki yerleri belirler (0 = kaleci). */
  startingEleven: string[];
  /** Yedek oyuncu id'leri. */
  substitutes: string[];
  instructions: TeamInstructions;
}

export const DEFAULT_TEAM_INSTRUCTIONS: Readonly<TeamInstructions> = Object.freeze({
  style: "balanced",
  pressing: "medium",
  tempo: "medium",
  defensiveLine: "medium",
  passing: "mixed",
});

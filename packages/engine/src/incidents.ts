import type { MatchEvent, TeamInstructions } from "@futballion/shared";
import type { SimulationPlayer } from "./tactics";

export const INCIDENT_EFFECTS = {
  // Tam kadrolu bir takımın bir dakikadaki temel olay olasılıkları.
  base: { yellow: 0.017, directRed: 0.00035, injury: 0.0017 },
  pressing: { low: 0.8, medium: 1, high: 1.4 },
  // Kondisyon 100'den 0'a düştükçe risk doğrusal olarak artar.
  maxConditionIncrease: { cards: 0.5, injury: 1.5 },
  experience: { minAge: 30, cardMultiplier: 0.7 },
  // Sarı kartlı oyuncu daha temkinli oynar. İkinci sarı kırmızıya dönüşür.
  bookedMultiplier: 0.45,
  redMatchesOut: 1,
  // Eşit olasılıkla 1, 2 veya 3 maç.
  maxInjuryMatchesOut: 3,
} as const;

type Incident = Pick<MatchEvent, "type" | "playerId" | "matchesOut">;

export function rollIncident(
  player: SimulationPlayer,
  pressing: TeamInstructions["pressing"],
  booked: boolean,
  lineupShare: number,
  roll: number,
  severityRoll: number,
): Incident[] {
  const effects = INCIDENT_EFFECTS;
  const condition = Math.min(100, Math.max(0, player.condition ?? 100));
  const fatigue = 1 - condition / 100;
  const exposure = effects.pressing[pressing] * lineupShare;
  const experience = (player.age ?? 0) >= effects.experience.minAge ? effects.experience.cardMultiplier : 1;
  const cardRisk = exposure * experience * (1 + fatigue * effects.maxConditionIncrease.cards);
  const directRed = effects.base.directRed * cardRisk;
  const yellow = effects.base.yellow * cardRisk * (booked ? effects.bookedMultiplier : 1);
  const injury = effects.base.injury * exposure * (1 + fatigue * effects.maxConditionIncrease.injury);
  const playerId = player.id;
  const red: Incident = { type: "red", playerId, matchesOut: effects.redMatchesOut };

  if (roll < injury) {
    return [{ type: "injury", playerId, matchesOut: 1 + Math.floor(severityRoll * effects.maxInjuryMatchesOut) }];
  }
  if (roll < injury + directRed) return [red];
  if (roll < injury + directRed + yellow) {
    const booking: Incident = { type: "yellow", playerId };
    return booked ? [booking, red] : [booking];
  }
  return [];
}

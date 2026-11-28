import type { TeamInstructions } from "@futballion/shared";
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

export function prepareIncidentRisk(player: SimulationPlayer, pressing: TeamInstructions["pressing"]) {
  const effects = INCIDENT_EFFECTS;
  const condition = Math.min(100, Math.max(0, player.condition ?? 100));
  const fatigue = 1 - condition / 100;
  const pressingMultiplier = effects.pressing[pressing];
  const experience = (player.age ?? 0) >= effects.experience.minAge ? effects.experience.cardMultiplier : 1;
  const cardFatigue = 1 + fatigue * effects.maxConditionIncrease.cards;
  const injuryFatigue = 1 + fatigue * effects.maxConditionIncrease.injury;

  return (lineupShare: number) => {
    // Yuvarlama farkı oluşmaması için eski çarpım ve toplam sırasını koru.
    const exposure = pressingMultiplier * lineupShare;
    const cardRisk = exposure * experience * cardFatigue;
    const injury = effects.base.injury * exposure * injuryFatigue;
    const red = injury + effects.base.directRed * cardRisk;
    const yellow = effects.base.yellow * cardRisk;
    return { injury, red, yellow: red + yellow, bookedYellow: red + yellow * effects.bookedMultiplier };
  };
}

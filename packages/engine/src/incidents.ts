import { cardMultiplier, injuryMultiplier, type TeamInstructions } from "@futballion/shared";
import type { SimulationPlayer } from "./tactics";

export const INCIDENT_EFFECTS = {
  // Tam kadrolu bir takımın bir dakikadaki temel olay olasılıkları.
  base: { yellow: 0.017, directRed: 0.00035, injury: 0.0017 },
  pressing: { low: 0.8, medium: 1, high: 1.4 },
  // Kondisyon 100'den 0'a düştükçe risk doğrusal olarak artar.
  maxConditionIncrease: { cards: 0.5 },
  // Sarı kartlı oyuncu daha temkinli oynar. İkinci sarı kırmızıya dönüşür.
  bookedMultiplier: 0.45,
  redMatchesOut: 2,
  secondYellowMatchesOut: 1,
  // Eşit olasılıkla 1, 2 veya 3 maç.
  maxInjuryMatchesOut: 3,
} as const;

export function prepareIncidentRisk(player: SimulationPlayer, pressing: TeamInstructions["pressing"], energy = player.condition ?? 100) {
  const effects = INCIDENT_EFFECTS;
  const condition = Math.min(100, Math.max(0, energy));
  const fatigue = 1 - condition / 100;
  const pressingMultiplier = effects.pressing[pressing];
  const experience = cardMultiplier(player.age ?? 26);
  const cardFatigue = 1 + fatigue * effects.maxConditionIncrease.cards;
  const injuryFatigue = injuryMultiplier(condition, player.age ?? 26);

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

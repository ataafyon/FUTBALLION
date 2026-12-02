import type { Player } from "@futballion/shared";

export interface MatchMoraleContext {
  played: boolean;
  minutes: number;
  teamResult: "win" | "draw" | "loss";
  goals: number;
  /** 30 yaş ve üzeri kaptanın liderlik puanı. Böyle bir kaptan yoksa 0. */
  captainLeadership: number;
}

const MORALE_BALANCE = {
  min: 0,
  max: 100,
  regulationMinutes: 90, // Oynama bonusu normal maç süresinde üst sınıra ulaşır.
  fullMatchBonus: 3, // Sahada kalınan süreyle orantılı olarak artar.
  unusedPlayerPenalty: -4, // Hiç süre almayan oyuncuya uygulanır.
  teamResult: { win: 2, draw: 0, loss: -2 }, // Sonuç tüm kadroyu etkiler.
  goalBonus: 2, // Sahaya çıkan oyuncunun attığı her gol için.
  captainLeadershipThreshold: 70,
  captainBonus: 1, // Eşiği geçen tecrübeli kaptan tüm kadroya moral verir.
  minRatingModifier: 0.95,
  maxRatingModifier: 1.05, // Moral 50 iken çarpan 1'dir.
} as const;

const NEUTRAL_MORALE = (MORALE_BALANCE.min + MORALE_BALANCE.max) / 2;

/** Bozuk (NaN) veri kalıcı moral kaydına ve oyuncu puanına sızmasın: nötr moral sayılır. */
function clampMorale(morale: number): number {
  if (Number.isNaN(morale)) return NEUTRAL_MORALE;
  return Math.min(MORALE_BALANCE.max, Math.max(MORALE_BALANCE.min, morale));
}

/** Sayı olmayan sayaçlar (dakika, gol, liderlik) 0 sayılır. */
function count(value: number): number {
  return Number.isNaN(value) ? 0 : value;
}

export function updateMoraleAfterMatch(
  player: Readonly<Pick<Player, "morale">>,
  { played, minutes, teamResult, goals, captainLeadership }: MatchMoraleContext,
): number {
  const minutesPlayed = Math.min(MORALE_BALANCE.regulationMinutes, Math.max(0, count(minutes)));
  const participation = played
    ? MORALE_BALANCE.fullMatchBonus * (minutesPlayed / MORALE_BALANCE.regulationMinutes)
      + MORALE_BALANCE.goalBonus * Math.max(0, count(goals))
    : MORALE_BALANCE.unusedPlayerPenalty;
  const leadership = count(captainLeadership) >= MORALE_BALANCE.captainLeadershipThreshold
    ? MORALE_BALANCE.captainBonus
    : 0;

  const current = Number.isNaN(player.morale) ? NEUTRAL_MORALE : player.morale;
  const morale = current + participation + MORALE_BALANCE.teamResult[teamResult] + leadership;
  return clampMorale(Math.round(morale));
}

export function moraleRatingModifier(morale: number): number {
  const { min, max, minRatingModifier, maxRatingModifier } = MORALE_BALANCE;
  const fraction = (clampMorale(morale) - min) / (max - min);
  return minRatingModifier + fraction * (maxRatingModifier - minRatingModifier);
}

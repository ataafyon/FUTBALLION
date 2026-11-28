import { createRng } from "@futballion/engine";
import { DEFAULT_TEAM_INSTRUCTIONS, type TeamInstructions } from "@futballion/shared";

export function chooseTactic(ownStrength: number, opponentStrength: number, seed: number): TeamInstructions {
  const scale = Math.max(Math.abs(ownStrength), Math.abs(opponentStrength), 1);
  const advantage = Math.max(-1, Math.min(1, 2 * (ownStrength - opponentStrength) / scale));
  // Eşit güçte dengeli oyun önde. Rakip farkı hücum ve savunma olasılıklarını kaydırır.
  const attackingChance = 0.3 + 0.25 * advantage;
  const defensiveChance = 0.3 - 0.25 * advantage;
  const roll = createRng(seed)();

  if (roll < attackingChance) {
    return { ...DEFAULT_TEAM_INSTRUCTIONS, style: "attacking", defensiveLine: "high" };
  }
  if (roll >= 1 - defensiveChance) {
    return { ...DEFAULT_TEAM_INSTRUCTIONS, style: "defensive", defensiveLine: "low" };
  }
  return { ...DEFAULT_TEAM_INSTRUCTIONS };
}

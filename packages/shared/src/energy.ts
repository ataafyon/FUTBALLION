export const clampEnergy = (energy: number) => Math.min(100, Math.max(0, energy));

function ageCurve(age: number, young: number, adult: number, veteran: number, from = 26, through = 26) {
  if (age < from) return adult + (young - adult) * Math.min(1, (from - age) / (from - 17));
  if (age > through) return adult + (veteran - adult) * Math.min(1, (age - through) / (34 - through));
  return adult;
}

export const fatigueMultiplier = (age: number) => ageCurve(age, 0.88, 1, 1.12, 25, 27);
export const recoveryRate = (age: number) => ageCurve(age, 0.55, 0.5, 0.45);
export const experienceBonus = (age: number) => ageCurve(age, -0.06, 0, 0.06);
export const physicalMultiplier = (age: number) => age <= 21 ? 1.04 : age >= 30 ? 0.96 : 1;
export const growthMultiplier = (age: number) => age <= 21 ? 1.4 : age >= 30 ? 0.5 : 1;
export const cardMultiplier = (age: number) => age >= 30 ? 0.85 : 1;
export const injuryMultiplier = (energy: number, age: number) =>
  (1 + Math.max(0, 40 - clampEnergy(energy)) / 20) * (age <= 21 ? 0.9 : age >= 30 ? 1.15 : 1);

export function matchEnergyCost(minutes: number, age: number): number {
  return 25 * Math.min(90, Math.max(0, minutes)) / 90 * fatigueMultiplier(age);
}

export function recoverEnergy(energy: number, hours: number, age: number, hourlyBonus = 0): number {
  return clampEnergy(energy + Math.max(0, hours) * (recoveryRate(age) + hourlyBonus));
}

export function energyAt(
  player: { condition: number; conditionUpdatedAt?: string; age: number },
  at: string,
  hourlyBonus = 0,
): number {
  const elapsed = Date.parse(at) - Date.parse(player.conditionUpdatedAt ?? at);
  return recoverEnergy(player.condition, Number.isFinite(elapsed) ? elapsed / 3_600_000 : 0, player.age, hourlyBonus);
}

const PERFORMANCE = [[0, 0.55], [30, 0.70], [50, 0.85], [70, 0.94], [100, 1]] as const;

export function energyPerformance(condition: number): number {
  const energy = clampEnergy(condition);
  for (let index = 1; index < PERFORMANCE.length; index++) {
    const [upper, max] = PERFORMANCE[index]!;
    if (energy <= upper) {
      const [lower, min] = PERFORMANCE[index - 1]!;
      const t = (energy - lower) / (upper - lower);
      return min + (max - min) * t * t * (3 - 2 * t);
    }
  }
  return 1;
}

import {
  ATTRIBUTE_GROUPS,
  ATTRIBUTE_MAX,
  ATTRIBUTE_MIN,
  FACILITY_MAX_LEVEL,
  FACILITY_MIN_LEVEL,
  clampEnergy,
  fatigueMultiplier,
  growthMultiplier,
  injuryMultiplier,
  type AttributeGroup,
  type Player,
  type PlayerAttributes,
} from "@futballion/shared";
import { createRng } from "./rng";

export * from "./sessions";

export type TrainingIntensity = "low" | "medium" | "high";

export interface TrainingOptions {
  intensity: TrainingIntensity;
  focus: AttributeGroup;
  trainingGroundLevel: number;
  minutesPlayed: number;
  seed: number;
  session?: { duration: number; second: boolean };
}

export interface TrainingResult {
  attributes: PlayerAttributes;
  condition: number;
  /** Oturum sonunda sakatlık olasılığı, 0–1 aralığında. */
  injuryRisk: number;
}

const TRAINING_BALANCE = {
  baseGrowth: 0.1,
  intensity: {
    low: { growthMultiplier: 0.75, costMultiplier: 0.6, injuryRisk: 0.005 },
    medium: { growthMultiplier: 1, costMultiplier: 1, injuryRisk: 0.015 },
    high: { growthMultiplier: 1.25, costMultiplier: 1.5, injuryRisk: 0.03 },
  },
  focusMultiplier: 1.25,
  // Tesis ekranındaki değerle aynı olmalı: @futballion/facilities trainingGround.growthPerLevel.
  growthPerFacilityLevel: 0.05,
  fullMatchMinutes: 90,
  fullMatchGrowthBonus: 0.25,
  growthVariation: 0.1,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function trainingEnergyCost(duration: number, intensity: TrainingIntensity, age: number): number {
  return (8 + (duration - 90) / 10) * TRAINING_BALANCE.intensity[intensity].costMultiplier * fatigueMultiplier(age);
}

export function applyTraining(
  player: Readonly<Pick<Player, "age" | "attributes" | "condition">>,
  options: TrainingOptions,
): TrainingResult {
  const balance = TRAINING_BALANCE;
  const intensity = balance.intensity[options.intensity];
  const groundLevel = clamp(options.trainingGroundLevel, FACILITY_MIN_LEVEL, FACILITY_MAX_LEVEL);
  const matchMinutes = clamp(options.minutesPlayed, 0, balance.fullMatchMinutes);
  const matchShare = matchMinutes / balance.fullMatchMinutes;
  const random = createRng(options.seed);
  const variation = 1 + (random() * 2 - 1) * balance.growthVariation;
  const durationScale = options.session ? options.session.duration / 90 : 1;
  const growthScale = options.session ? durationScale * (options.session.second ? 0.25 : 0.5) : 1;
  const growth = balance.baseGrowth * growthMultiplier(player.age) * intensity.growthMultiplier
    * (1 + (groundLevel - FACILITY_MIN_LEVEL) * balance.growthPerFacilityLevel)
    * (1 + matchShare * balance.fullMatchGrowthBonus) * variation;

  // Küsuratlı değişimler oturumlar arasında birikir.
  const attributes = { ...player.attributes };
  for (const group of Object.values(ATTRIBUTE_GROUPS)) {
    const focusMultiplier = group === ATTRIBUTE_GROUPS[options.focus] ? balance.focusMultiplier : 1;
    const change = growth * focusMultiplier * growthScale;
    for (const attribute of group.attributes) {
      attributes[attribute] = clamp(attributes[attribute] + change, ATTRIBUTE_MIN, ATTRIBUTE_MAX);
    }
  }

  const condition = clampEnergy(player.condition - trainingEnergyCost(options.session?.duration ?? 90, options.intensity, player.age));
  const injuryRisk = clamp(intensity.injuryRisk * durationScale * injuryMultiplier(condition, player.age), 0, 1);
  return { attributes, condition, injuryRisk };
}

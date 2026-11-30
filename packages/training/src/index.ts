import {
  ATTRIBUTE_GROUPS,
  ATTRIBUTE_MAX,
  ATTRIBUTE_MIN,
  FACILITY_MAX_LEVEL,
  FACILITY_MIN_LEVEL,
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
  age: {
    young: { through: 21, growth: 0.2 },
    adult: { through: 29, growth: 0.1 },
    veteran: { decline: 0.06, declinePerYear: 0.005 },
  },
  intensity: {
    low: { growthMultiplier: 0.75, conditionCost: 3, injuryRisk: 0.005 },
    medium: { growthMultiplier: 1, conditionCost: 6, injuryRisk: 0.015 },
    high: { growthMultiplier: 1.25, conditionCost: 10, injuryRisk: 0.03 },
  },
  focusMultiplier: 1.25,
  // Tesis ekranındaki değerle aynı olmalı: @futballion/facilities trainingGround.growthPerLevel.
  growthPerFacilityLevel: 0.05,
  fullMatchMinutes: 90,
  fullMatchGrowthBonus: 0.25,
  growthVariation: 0.1,
  fatigueRiskMultiplier: 1,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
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
  const fatigueScale = options.session?.second ? 1.5 : 1;

  const { young, adult, veteran } = balance.age;
  const baseGrowth = player.age <= young.through ? young.growth : adult.growth;
  const growth = baseGrowth * intensity.growthMultiplier
    * (1 + (groundLevel - FACILITY_MIN_LEVEL) * balance.growthPerFacilityLevel)
    * (1 + matchShare * balance.fullMatchGrowthBonus) * variation;
  const decline = veteran.decline + (player.age - adult.through - 1) * veteran.declinePerYear;

  // Küsuratlı değişimler oturumlar arasında birikir.
  const attributes = { ...player.attributes };
  for (const group of Object.values(ATTRIBUTE_GROUPS)) {
    const focusMultiplier = group === ATTRIBUTE_GROUPS[options.focus] ? balance.focusMultiplier : 1;
    const change = (player.age <= adult.through ? growth * focusMultiplier : -decline) * growthScale;
    for (const attribute of group.attributes) {
      attributes[attribute] = clamp(attributes[attribute] + change, ATTRIBUTE_MIN, ATTRIBUTE_MAX);
    }
  }

  const condition = clamp(player.condition - Math.round(intensity.conditionCost * durationScale * fatigueScale), 0, 100);
  const fatigue = 1 - condition / 100;
  const injuryRisk = clamp(intensity.injuryRisk * durationScale * fatigueScale * (1 + fatigue * balance.fatigueRiskMultiplier), 0, 1);
  return { attributes, condition, injuryRisk };
}

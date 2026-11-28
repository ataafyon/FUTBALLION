import type { Position } from "@futballion/shared";

// Tutarlar tesis maliyetleriyle aynı ölçekte, tam sayı oyun parası birimindedir.
export const VALUATION_BALANCE = {
  baseValue: 100_000,
  baseRating: 50,
  ratingGrowthFactor: 1.045,
  ageBands: [
    { minAge: 35, multiplier: 0.50 },
    { minAge: 33, multiplier: 0.60 },
    { minAge: 31, multiplier: 0.75 },
    { minAge: 28, multiplier: 0.92 },
    { minAge: 21, multiplier: 1 },
  ],
  youngAgeMultiplier: 0.90,
  positionMultipliers: {
    GK: 0.90,
    DF: 0.95,
    MF: 1,
    FW: 1.10,
  } satisfies Record<Position, number>,
  fullValueContractYears: 1,
  expiredContractMultiplier: 0.50,
  auctionStartMultiplier: 0.75,
} as const;

import type { LeagueTier } from "@futballion/shared";

// GAME_DESIGN §12: Öneri - ekip onayı bekliyor.
export const ECONOMY_BALANCE = {
  currencyName: "Aslan",
  currencyCode: "AS",
  startingBudget: 500_000,
  ticketPrice: 12,
  wageBands: [
    { maxAge: 21, min: 350, max: 450 },
    { maxAge: 29, min: 550, max: 750 },
    { maxAge: Infinity, min: 450, max: 650 },
  ],
  tiers: {
    1: { tvShare: 20_000, occupancy: 80, lastPlacePrize: 120_000, prizeStep: 12_000 },
    2: { tvShare: 16_000, occupancy: 70, lastPlacePrize: 90_000, prizeStep: 8_000 },
    3: { tvShare: 12_000, occupancy: 60, lastPlacePrize: 60_000, prizeStep: 6_000 },
  } satisfies Record<LeagueTier, {
    tvShare: number;
    occupancy: number;
    lastPlacePrize: number;
    prizeStep: number;
  }>,
} as const;

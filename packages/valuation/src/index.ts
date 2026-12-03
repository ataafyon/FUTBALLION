import { ratingFromAttributes } from "@futballion/engine";
import type { Player } from "@futballion/shared";
import { VALUATION_BALANCE as balance } from "./balance";

type ValuationPlayer = Readonly<Pick<Player, "age" | "attributes" | "position" | "contractYears">>;

/** Tahmini piyasa değeri, tam sayı oyun parası. */
export function marketValue(player: ValuationPlayer): number {
  const rating = ratingFromAttributes(player.position, player.attributes);
  const ratingMultiplier = balance.ratingGrowthFactor ** (rating - balance.baseRating);
  const ageMultiplier = balance.ageBands.find(({ minAge }) => player.age >= minAge)?.multiplier
    ?? balance.youngAgeMultiplier;
  // Sayı olmayan sözleşme süresi (bozuk kayıt) bitmiş sözleşme sayılır; NaN kadro değerine yayılmasın.
  const contractYears = Number.isNaN(player.contractYears) ? 0 : player.contractYears;
  const contractProgress = Math.min(1, Math.max(0, contractYears / balance.fullValueContractYears));
  const contractMultiplier = balance.expiredContractMultiplier
    + (1 - balance.expiredContractMultiplier) * contractProgress;

  return Math.round(
    balance.baseValue * ratingMultiplier * ageMultiplier
    * balance.positionMultipliers[player.position] * contractMultiplier,
  );
}

export function squadValue(players: readonly ValuationPlayer[]): number {
  return players.reduce((total, player) => total + marketValue(player), 0);
}

export function suggestedStartPrice(player: ValuationPlayer): number {
  return Math.round(marketValue(player) * balance.auctionStartMultiplier);
}

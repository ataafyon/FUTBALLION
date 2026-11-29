import { fanShopIncome, maintenanceCost, stadiumCapacity } from "@futballion/facilities";
import { CLUBS_PER_LEAGUE, FACILITY_TYPES, type Club, type LeagueTier, type Player } from "@futballion/shared";
import { ECONOMY_BALANCE as balance } from "./balance";

export { ECONOMY_BALANCE } from "./balance";

type WagePlayer = Pick<Player, "age" | "salary">;

/** Bilet, TV ve mağazanın maç günü toplam brüt geliri. */
export function matchdayIncome(club: Pick<Club, "facilities">, isHome: boolean, tier: LeagueTier): number {
  const { tvShare, occupancy } = balance.tiers[tier];
  const { stadium, fanShop } = club.facilities;
  const attendance = isHome ? Math.floor(stadiumCapacity(stadium.level) * occupancy / 100) : 0;
  return attendance * balance.ticketPrice + tvShare + fanShopIncome(fanShop.level);
}

/** Bir lig haftasında, tek maç günü için ödenen toplam kadro maaşı. */
export function weeklyWages(players: readonly WagePlayer[]): number {
  return players.reduce((total, player) => {
    if (!Number.isFinite(player.salary) || player.salary < 0) {
      throw new RangeError("Oyuncu maaşı geçersiz: eksi veya sayı olmayan maaş olamaz.");
    }
    // GAME_DESIGN §12: pozitif maaş aynen ödenir, 0 ise yaş tablosundaki varsayılan kullanılır.
    if (player.salary > 0) return total + player.salary;
    const band = balance.wageBands.find(({ maxAge }) => player.age <= maxAge);
    if (!band) throw new RangeError("Oyuncu yaşı geçersiz.");
    return total + (band.min + band.max) / 2;
  }, 0);
}

export function seasonEndPrize(tier: LeagueTier, position: number): number {
  if (!Number.isInteger(position) || position < 1 || position > CLUBS_PER_LEAGUE) {
    throw new RangeError(`Lig sırası 1 ile ${CLUBS_PER_LEAGUE} arasında bir tam sayı olmalı.`);
  }
  const { lastPlacePrize, prizeStep } = balance.tiers[tier];
  return lastPlacePrize + (CLUBS_PER_LEAGUE - position) * prizeStep;
}

/** Maç gelirini ve rutin giderleri bütçeye yansıtır. */
export function applyMatchday<T extends Pick<Club, "budget" | "facilities">>(
  club: T,
  players: readonly WagePlayer[],
  isHome: boolean,
  tier: LeagueTier,
): T {
  const maintenance = FACILITY_TYPES.reduce(
    (total, type) => total + maintenanceCost(type, club.facilities[type].level),
    0,
  );
  const budget = club.budget + matchdayIncome(club, isHome, tier) - weeklyWages(players) - maintenance;
  return { ...club, budget };
}

import { createRng, ratingFromAttributes } from "@futballion/engine";
import {
  SQUAD_MIN_IN_SEASON,
  type Club,
  type Player,
  type Position,
} from "@futballion/shared";
import { blockedAmount, minimumNextBid, placeBid, type Auction } from "@futballion/transfer";
import { marketValue, suggestedStartPrice } from "@futballion/valuation";

// Botların başlangıç kadrosundaki mevki dağılımı.
const TARGET_DEPTH: Record<Position, number> = { GK: 3, DF: 8, MF: 8, FW: 6 };

function positionDepth(squad: readonly Player[]): Record<Position, number> {
  const depth = { GK: 0, DF: 0, MF: 0, FW: 0 };
  for (const player of squad) depth[player.position]++;
  return depth;
}

/** Bir turda en fazla bir satış önerir. */
export function botListings(
  club: Pick<Club, "id">,
  players: readonly Player[],
  seed: number,
): Pick<Auction, "playerId" | "sellerClubId" | "startPrice">[] {
  const squad = players.filter((player) => player.clubId === club.id);
  if (squad.length <= SQUAD_MIN_IN_SEASON) return [];

  const depth = positionDepth(squad);
  const random = createRng(seed);
  const candidates = squad.flatMap((player) => {
    const surplus = depth[player.position] - TARGET_DEPTH[player.position];
    if (surplus <= 0) return [];

    return [{
      player,
      surplus,
      rating: ratingFromAttributes(player.position, player.attributes),
      tieBreaker: random(),
    }];
  });
  candidates.sort((a, b) => b.surplus - a.surplus || a.rating - b.rating || a.tieBreaker - b.tieBreaker);
  const candidate = candidates[0];
  return candidate ? [{
    playerId: candidate.player.id,
    sellerClubId: club.id,
    startPrice: suggestedStartPrice(candidate.player),
  }] : [];
}

/** Sonuçlandırılmamış açık artırmalardan yalnızca yeni teklif alanları döndürür. */
export function botBids(
  club: Pick<Club, "id">,
  players: readonly Player[],
  budget: number,
  auctions: readonly Auction[],
  now: Date,
  seed: number,
): Auction[] {
  const squad = players.filter((player) => player.clubId === club.id);
  const depth = positionDepth(squad);
  const playersById = new Map(players.map((player) => [player.id, player]));
  let remainingBudget = Math.floor(budget * 0.4) - blockedAmount(club.id, [...auctions]);
  if (!(remainingBudget > 0) || !Number.isFinite(now.getTime())) return [];

  let squadSize = squad.length;
  const random = createRng(seed);
  const candidates = auctions.flatMap((auction) => {
    const player = playersById.get(auction.playerId);
    const amount = minimumNextBid(auction);
    if (blockedAmount(club.id, [auction]) > 0) {
      squadSize++;
      if (player) depth[player.position]++;
      return [];
    }
    if (!player || player.clubId === club.id || amount > Math.floor(marketValue(player) * 1.2)) {
      return [];
    }

    return [{ auction, position: player.position, amount, tieBreaker: random() }];
  });

  // Kadrosunda kalecisi eksik olan bot önce kaleci arar.
  candidates.sort((a, b) => Number(b.position === "GK") - Number(a.position === "GK")
    || a.amount - b.amount || a.tieBreaker - b.tieBreaker);

  const updates: Auction[] = [];
  const targetedPlayers = new Set<string>();
  for (const { auction, position, amount } of candidates) {
    if (depth[position] >= TARGET_DEPTH[position] || targetedPlayers.has(auction.playerId)) continue;

    const result = placeBid(auction, { clubId: club.id, amount, at: now.toISOString() }, {
      now,
      bidderBudget: remainingBudget,
      bidderSquadSize: squadSize,
    });
    if (!result.ok) continue;

    updates.push(result.auction);
    targetedPlayers.add(auction.playerId);
    depth[position]++;
    squadSize++;
    remainingBudget -= amount;
  }

  return updates;
}

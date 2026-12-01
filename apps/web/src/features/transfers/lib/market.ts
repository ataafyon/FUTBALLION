import { AUCTION_DURATION_HOURS, SQUAD_MIN_IN_SEASON, type Player } from "@futballion/shared";
import { blockedAmount, placeBid, resolveAuction, timeLeftMs, type Auction } from "@futballion/transfer";
import { generateBotClub } from "@futballion/worldgen";

export interface Listing {
  auction: Auction;
  player: Player;
}

const HOUR = 3_600_000;
const DEMO_BUDGET = 1_000_000;

export function demoMarket(now: Date): Listing[] {
  return Array.from({ length: 12 }, (_, index) => {
    const { players } = generateBotClub({
      id: `transfer-bot-${index}`, worldId: "demo", leagueId: "demo-lig",
      seed: index + 39, startingBudget: DEMO_BUDGET,
    });
    const player = players[[0, 3, 11, 19][index % 4] + Math.floor(index / 4)];
    return {
      player,
      auction: {
        id: player.id, playerId: player.id, sellerClubId: player.clubId,
        startPrice: 35_000 + ((index * 7) % 12) * 10_000,
        endsAt: new Date(now.getTime() + (index + 1) * 2 * HOUR).toISOString(),
        bids: [],
      },
    };
  });
}

/** Oyunun parası Aslan (AS): 1250000 → "1.250.000 AS". */
export function formatAslan(amount: number): string {
  return `${Math.round(amount).toLocaleString("tr-TR")} AS`;
}

export function highestPrice(auction: Auction) {
  return auction.bids.reduce((price, bid) => Math.max(price, bid.amount), 0);
}

export function openListings(listings: Listing[], now: Date) {
  return listings.filter(({ auction }) => timeLeftMs(auction, now) > 0);
}

export function filterListings(listings: Listing[], filters: {
  position: string; minAge: string; maxAge: string; minPrice: string; maxPrice: string; sort: string;
}) {
  return listings.filter(({ player, auction }) => {
    const price = highestPrice(auction) || auction.startPrice;
    return (!filters.position || player.position === filters.position)
      && (!filters.minAge || player.age >= Number(filters.minAge))
      && (!filters.maxAge || player.age <= Number(filters.maxAge))
      && (!filters.minPrice || price >= Number(filters.minPrice))
      && (!filters.maxPrice || price <= Number(filters.maxPrice));
  }).sort((a, b) => filters.sort === "price"
    ? (highestPrice(a.auction) || a.auction.startPrice) - (highestPrice(b.auction) || b.auction.startPrice)
    : Date.parse(a.auction.endsAt) - Date.parse(b.auction.endsAt));
}

export function account(clubId: string, players: Player[], listings: Listing[], now: Date) {
  let budget = DEMO_BUDGET;
  let roster = [...players];
  const open = openListings(listings, now).map(({ auction }) => auction);
  for (const { auction, player } of listings) {
    const result = resolveAuction(auction, now);
    if (result.status !== "sold") continue;
    if (auction.sellerClubId === clubId) {
      budget += result.winner.amount;
      roster = roster.filter(({ id }) => id !== player.id);
    }
    if (result.winner.clubId === clubId) {
      budget -= result.winner.amount;
      roster.push({ ...player, clubId });
    }
  }
  const blocked = blockedAmount(clubId, open);
  const listed = new Set(open.filter((auction) => auction.sellerClubId === clubId).map((auction) => auction.playerId));
  return { budget, roster, open, blocked, saleOptions: roster.filter(({ id }) => !listed.has(id)) };
}

export function submitBid(listing: Listing, clubId: string, amount: number, current: ReturnType<typeof account>, now: Date) {
  const otherAuctions = current.open.filter(({ id }) => id !== listing.auction.id);
  return placeBid(listing.auction, { clubId, amount, at: now.toISOString() }, {
    now,
    bidderBudget: current.budget - blockedAmount(clubId, otherAuctions),
    bidderSquadSize: current.roster.length + otherAuctions.filter((auction) => blockedAmount(clubId, [auction]) > 0).length,
  });
}

export function createListing(current: ReturnType<typeof account>, playerId: string, startPrice: number, now: Date) {
  const player = current.saleOptions.find(({ id }) => id === playerId);
  if (!player) return { error: "Satışa uygun bir oyuncu seçin." };
  if (current.saleOptions.length <= SQUAD_MIN_IN_SEASON) {
    return { error: `Kadroda en az ${SQUAD_MIN_IN_SEASON} oyuncu kalmalıdır.` };
  }
  if (!Number.isSafeInteger(startPrice) || startPrice <= 0) {
    return { error: "Başlangıç fiyatı pozitif bir tam sayı olmalıdır." };
  }
  return { listing: {
    player,
    auction: {
      id: `${player.id}-${now.getTime()}`, playerId, sellerClubId: player.clubId,
      startPrice, endsAt: new Date(now.getTime() + AUCTION_DURATION_HOURS * HOUR).toISOString(), bids: [],
    },
  } };
}

import { AUCTION_EXTENSION_MINUTES, SQUAD_MAX_IN_SEASON } from "@futballion/shared";

export interface Bid {
  clubId: string;
  amount: number;
  at: string;
}

export interface Auction {
  id: string;
  playerId: string;
  sellerClubId: string;
  startPrice: number;
  endsAt: string;
  bids: Bid[];
}

export type BidContext = {
  now: Date;
  /** Diğer açık artırmalardaki blokeler düşüldükten sonra bu artırmaya ayrılabilecek tutar. */
  bidderBudget: number;
  bidderSquadSize: number;
};

const EXTENSION_MS = AUCTION_EXTENSION_MINUTES * 60_000;

function highestBid(auction: Auction): Bid | undefined {
  let highest: Bid | undefined;
  for (const bid of auction.bids) {
    if (!highest || bid.amount > highest.amount) highest = bid;
  }
  return highest;
}

export function minimumNextBid(auction: Auction): number {
  const highest = highestBid(auction);
  if (!highest) return auction.startPrice;

  return highest.amount + Math.ceil(highest.amount / 20);
}

/** Kalan süre. Bitiş zamanı okunamazsa NaN döner. */
export function timeLeftMs(auction: Auction, now: Date): number {
  return Math.max(0, Date.parse(auction.endsAt) - now.getTime());
}

export function placeBid(
  auction: Auction,
  bid: Bid,
  ctx: BidContext,
): { ok: true; auction: Auction } | { ok: false; reason: string } {
  const remaining = timeLeftMs(auction, ctx.now);
  if (!(remaining > 0)) {
    return { ok: false, reason: "Açık artırma sona erdi." };
  }
  if (bid.clubId === auction.sellerClubId) {
    return { ok: false, reason: "Kendi oyuncunuza teklif veremezsiniz." };
  }
  if (!Number.isSafeInteger(bid.amount) || bid.amount <= 0) {
    return { ok: false, reason: "Teklif tutarı pozitif bir tam sayı olmalıdır." };
  }

  const minimum = minimumNextBid(auction);
  if (bid.amount < minimum) {
    return { ok: false, reason: `En düşük teklif tutarı ${minimum.toLocaleString("tr-TR")} AS.` };
  }
  if (!(ctx.bidderBudget >= bid.amount)) {
    return { ok: false, reason: "Teklif için yeterli bütçeniz yok." };
  }
  if (!(ctx.bidderSquadSize < SQUAD_MAX_IN_SEASON)) {
    return { ok: false, reason: `Kadro sınırı ${SQUAD_MAX_IN_SEASON} oyuncudur.` };
  }

  return {
    ok: true,
    auction: {
      ...auction,
      endsAt: remaining <= EXTENSION_MS
        ? new Date(Date.parse(auction.endsAt) + EXTENSION_MS).toISOString()
        : auction.endsAt,
      bids: [...auction.bids, { ...bid }],
    },
  };
}

/** Henüz sonuçlandırılmamış açık artırmalarda önde olunan tekliflerin toplamı. */
export function blockedAmount(clubId: string, auctions: Auction[]): number {
  return auctions.reduce((total, auction) => {
    const highest = highestBid(auction);
    return highest?.clubId === clubId ? total + highest.amount : total;
  }, 0);
}

export function resolveAuction(
  auction: Auction,
  now: Date,
): { status: "open" } | { status: "sold"; winner: Bid } | { status: "unsold" } {
  const remaining = timeLeftMs(auction, now);
  if (Number.isNaN(remaining)) throw new RangeError("Açık artırmanın bitiş zamanı geçersiz.");
  if (remaining > 0) return { status: "open" };

  const winner = highestBid(auction);
  return winner ? { status: "sold", winner } : { status: "unsold" };
}

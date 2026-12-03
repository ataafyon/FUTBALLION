import { describe, expect, it } from "vitest";
import { blockedAmount, minimumNextBid, placeBid, resolveAuction, timeLeftMs } from "./index";
import type { Auction, Bid, BidContext } from "./index";

const auction: Auction = {
  id: "auction-1",
  playerId: "player-1",
  sellerClubId: "seller",
  startPrice: 100,
  endsAt: "2026-12-02T12:00:00.000Z",
  bids: [],
};
const ctx: BidContext = {
  now: new Date("2026-12-01T12:00:00.000Z"),
  bidderBudget: 1_000,
  bidderSquadSize: 29,
};

function bid(clubId: string, amount: number, now = ctx.now): Bid {
  return { clubId, amount, at: now.toISOString() };
}

describe("minimumNextBid", () => {
  it("starts at the listing price and rounds a 5% increase up", () => {
    expect(minimumNextBid(auction)).toBe(100);
    expect(minimumNextBid({ ...auction, bids: [bid("a", 100)] })).toBe(105);
    expect(minimumNextBid({ ...auction, bids: [bid("a", 101), bid("b", 100)] })).toBe(107);
  });
});

describe("placeBid", () => {
  it("accepts a first bid at the listing price with exactly enough budget and one free slot", () => {
    const offer = bid("a", 100);
    expect(placeBid(auction, offer, { ...ctx, bidderBudget: 100 })).toEqual({
      ok: true,
      auction: { ...auction, bids: [offer] },
    });
    expect(auction.bids).toEqual([]);
  });

  it("rejects bids below the listing price", () => {
    expect(placeBid(auction, bid("a", 99), ctx)).toEqual({
      ok: false, reason: "En düşük teklif tutarı 100 AS.",
    });
  });

  it("writes large minimums with a thousands separator and the game currency", () => {
    expect(placeBid({ ...auction, startPrice: 36_750 }, bid("a", 36_000), ctx)).toEqual({
      ok: false, reason: "En düşük teklif tutarı 36.750 AS.",
    });
  });

  it("rejects ties and increases below 5%, then accepts the exact minimum", () => {
    const leading = bid("a", 100);
    const listed = { ...auction, bids: [leading] };
    for (const amount of [100, 104]) {
      expect(placeBid(listed, bid("b", amount), ctx)).toEqual({
        ok: false, reason: "En düşük teklif tutarı 105 AS.",
      });
    }
    const offer = bid("b", 105);
    expect(placeBid(listed, offer, ctx)).toEqual({
      ok: true, auction: { ...listed, bids: [leading, offer] },
    });
  });

  it("rejects the seller, insufficient budget and a full squad", () => {
    expect(placeBid(auction, bid("seller", 100), ctx)).toEqual({
      ok: false, reason: "Kendi oyuncunuza teklif veremezsiniz.",
    });
    expect(placeBid(auction, bid("a", 100), { ...ctx, bidderBudget: 99 })).toEqual({
      ok: false, reason: "Teklif için yeterli bütçeniz yok.",
    });
    expect(placeBid(auction, bid("a", 100), { ...ctx, bidderSquadSize: 30 })).toEqual({
      ok: false, reason: "Kadro sınırı 30 oyuncudur.",
    });
  });

  it.each([NaN, Infinity, 100.5, 0, -100])("rejects invalid amount %s", (amount) => {
    expect(placeBid(auction, bid("a", amount), ctx)).toEqual({
      ok: false, reason: "Teklif tutarı pozitif bir tam sayı olmalıdır.",
    });
  });

  it.each([
    ["11:54:59.999", "12:00:00.000"],
    ["11:55:00.000", "12:05:00.000"],
    ["11:59:59.999", "12:05:00.000"],
  ])("accepts at %s and sets the end to %s", (time, end) => {
    const now = new Date(`2026-12-02T${time}Z`);
    const offer = bid("a", 100, now);
    expect(placeBid(auction, offer, { ...ctx, now })).toEqual({
      ok: true, auction: { ...auction, endsAt: `2026-12-02T${end}Z`, bids: [offer] },
    });
  });

  it("can extend an already extended auction again", () => {
    const listed = { ...auction, endsAt: "2026-12-02T12:05:00.000Z", bids: [bid("a", 100)] };
    const now = new Date(auction.endsAt);
    const offer = bid("b", 105, now);
    expect(placeBid(listed, offer, { ...ctx, now })).toEqual({
      ok: true,
      auction: { ...listed, endsAt: "2026-12-02T12:10:00.000Z", bids: [...listed.bids, offer] },
    });
  });

  it.each(["12:00:00.000", "12:00:01.000"])("rejects at or after the end (%s)", (time) => {
    const now = new Date(`2026-12-02T${time}Z`);
    expect(placeBid(auction, bid("a", 100), { ...ctx, now })).toEqual({
      ok: false, reason: "Açık artırma sona erdi.",
    });
  });
});

describe("timeLeftMs", () => {
  it("reports remaining milliseconds and clamps expired auctions to zero", () => {
    expect(timeLeftMs(auction, ctx.now)).toBe(86_400_000);
    expect(timeLeftMs(auction, new Date(auction.endsAt))).toBe(0);
    expect(timeLeftMs(auction, new Date("2026-12-02T12:00:01.000Z"))).toBe(0);
  });
});

describe("blockedAmount", () => {
  it("adds only the winning amount of each supplied auction", () => {
    const auctions = [
      { ...auction, bids: [bid("a", 200), bid("b", 105), bid("a", 100)] },
      { ...auction, id: "auction-2", bids: [bid("a", 100), bid("b", 105)] },
      { ...auction, id: "auction-3", bids: [bid("a", 120)] },
      { ...auction, id: "auction-4" },
    ];
    expect(blockedAmount("a", auctions)).toBe(320);
    expect(blockedAmount("b", auctions)).toBe(105);
    expect(blockedAmount("c", auctions)).toBe(0);
    expect(blockedAmount("a", [])).toBe(0);
  });
});

describe("resolveAuction", () => {
  it("is open before expiry and unsold at expiry without bids", () => {
    expect(resolveAuction(auction, ctx.now)).toEqual({ status: "open" });
    expect(resolveAuction(auction, new Date(auction.endsAt))).toEqual({ status: "unsold" });
  });

  it("selects the highest bid, keeping the first in the list if stored bids tie", () => {
    const winner = bid("a", 105);
    const listed = { ...auction, bids: [winner, bid("b", 100), bid("c", 105)] };
    expect(resolveAuction(listed, ctx.now)).toEqual({ status: "open" });
    expect(resolveAuction(listed, new Date(auction.endsAt))).toEqual({ status: "sold", winner });
  });

  it("bitiş zamanı okunamazsa satmak yerine hata verir", () => {
    const broken = { ...auction, endsAt: "", bids: [bid("a", 105)] };
    expect(Number.isNaN(timeLeftMs(broken, ctx.now))).toBe(true);
    expect(() => resolveAuction(broken, ctx.now)).toThrow(RangeError);
    expect(placeBid(broken, bid("b", 200), ctx).ok).toBe(false);
  });
});

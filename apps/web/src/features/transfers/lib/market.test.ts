import { describe, expect, it } from "vitest";
import { account, createListing, demoMarket, filterListings, formatAslan, openListings, submitBid } from "./market";

const now = new Date("2026-11-28T12:00:00Z");
const listings = demoMarket(now);
const clubId = "yerel-kulup";

describe("transfer pazarı", () => {
  it("bot ilanlarını mevki, yaş ve fiyata göre süzer ve sıralar", () => {
    const [first, ...rest] = listings;
    const options = { position: first.player.position, minAge: "17", maxAge: "34", minPrice: "", maxPrice: "155000", sort: "price" };
    const filtered = filterListings([...rest.reverse(), first], options);
    expect(filtered[0]).toBe(first);
    expect(filtered.every(({ player }) => player.position === first.player.position)).toBe(true);
    expect(filterListings(listings, { ...options, minAge: "35" })).toEqual([]);
    expect(filterListings(listings, { ...options, maxPrice: "1" })).toEqual([]);
    expect(filterListings([...listings].reverse(), { ...options, sort: "end" })[0]).toBe(first);
  });

  it("süresi dolan ilanı kaldırır ve kazananın bütçesini ve kadrosunu günceller", () => {
    const [listing] = listings;
    const amount = listing.auction.startPrice;
    const result = submitBid(listing, clubId, amount, account(clubId, [], listings, now), now);
    if (!result.ok) throw new Error(result.reason);

    const updated = [{ ...listing, auction: result.auction }];
    expect(account(clubId, [], updated, now).blocked).toBe(amount);
    const end = new Date(result.auction.endsAt);
    expect(openListings(updated, end)).toEqual([]);
    const settled = account(clubId, [], updated, end);
    expect(settled.budget).toBe(1_000_000 - amount);
    expect(settled.blocked).toBe(0);
    expect(settled.roster).toEqual([{ ...listing.player, clubId }]);
  });

  it("diğer ilanlara ayrılan parayı düşer, aynı ilandaki blokeyi kullanabilir", () => {
    const [first, second] = listings;
    const initial = submitBid(first, clubId, 950_000, account(clubId, [], listings, now), now);
    if (!initial.ok) throw new Error(initial.reason);

    const leading = { ...first, auction: initial.auction };
    const current = account(clubId, [], [leading, second], now);
    expect(submitBid(leading, clubId, 997_500, current, now).ok).toBe(true);
    expect(submitBid(second, clubId, second.auction.startPrice, current, now).ok).toBe(false);
  });

  it("satışta fiyatı, mükerrer ilanı ve kadro alt sınırını denetler", () => {
    const players = Array.from({ length: 19 }, (_, index) => ({ ...listings[0].player, id: String(index), clubId }));
    const current = account(clubId, players, [], now);
    expect(createListing(current, "0", 1.5, now).error).toBeTruthy();
    const { listing } = createListing(current, "0", 10_000, now);
    if (!listing) throw new Error("Satış ilanı oluşturulamadı.");

    const offered = account(clubId, players, [listing], now);
    expect(Date.parse(listing.auction.endsAt) - now.getTime()).toBe(86_400_000);
    expect(createListing(offered, "0", 10_000, now).error).toBeTruthy();
    expect(createListing(offered, "1", 10_000, now).error).toBeTruthy();
    const expired = account(clubId, players, [listing], new Date(listing.auction.endsAt));
    expect(expired.saleOptions).toHaveLength(19);
  });

  it("tutarları oyunun parası Aslan (AS) ile gösterir", () => {
    expect(formatAslan(1_000_000)).toBe("1.000.000 AS");
    expect(formatAslan(36_750)).toBe("36.750 AS");
    expect(formatAslan(0)).toBe("0 AS");
    expect(formatAslan(-2500)).toBe("-2.500 AS");
    expect(formatAslan(99.6)).toBe("100 AS");
  });
});

import { STARTING_ATTRIBUTES } from "@futballion/shared";
import { expect, it } from "vitest";
import { filterListings, formatAslan, timeRemaining, toMarket, type AuctionRow, type PlayerRow } from "./market";

const now = Date.parse("2026-12-02T13:00:00Z");
const player: PlayerRow = {
  id: "p1", first_name: "Deniz", last_name: "Bozkır", age: 24, shirt_number: 8,
  position: "MF", attributes: STARTING_ATTRIBUTES,
};
const base: AuctionRow = {
  id: "a1", player_id: player.id, player, seller_club_id: "other", start_price: 100,
  ends_at: "2026-12-02T12:59:59Z", status: "open", leading: [{ club_id: "mine", amount: 110 }],
  own: [{ amount: 110 }],
};

it("yalnızca önde olunan sonuçlanmamış ilanların tutarını bloke eder", () => {
  const rows: AuctionRow[] = [
    base,
    { ...base, id: "a2", leading: [{ club_id: "rival", amount: 130 }] },
    { ...base, id: "a3", status: "sold" },
    { ...base, id: "a4", seller_club_id: "mine", leading: [], own: [] },
  ];
  const market = toMarket({ id: "mine", budget: 500_000 }, rows, [player, { ...player, id: "p2" }], now);
  expect(market).toMatchObject({ blocked: 110, available: 499_890, serverNow: now });
  expect(market.bids).toMatchObject([{ ahead: true, myBid: 110 }, { ahead: false, myBid: 110 }]);
  expect(market.market.map(({ id }) => id)).toEqual(["a1", "a2"]);
  expect(market.own.map(({ id }) => id)).toEqual(["a4"]);
  expect(market.recent.map(({ id }) => id)).toEqual(["a3"]);
  expect(market.players.map(({ id }) => id)).toEqual(["p2"]);
});

it("kalan süreyi sunucu saatine ve güncel bitişe göre gösterir", () => {
  expect(timeRemaining(Date.parse(base.ends_at), now)).toBe("Süre doldu");
  expect(timeRemaining(Date.parse("2026-12-02T13:04:59Z"), now)).toBe("0 sa 4 dk 59 sn");
});

it.each([[1_000_000, "1.000.000 AS"], [36_750, "36.750 AS"], [0, "0 AS"], [-2500, "-2.500 AS"], [99.6, "100 AS"]])(
  "%s AS tutarını Türkçe biçimler",
  (amount, formatted) => expect(formatAslan(amount)).toBe(formatted),
);

it("pazarı mevki, yaş ve güncel fiyata göre süzer ve sıralar", () => {
  const rows = [
    base,
    { ...base, id: "a2", leading: [] },
    { ...base, id: "a3", leading: [{ club_id: "other", amount: 130 }] },
    { ...base, id: "a4", player: { ...player, position: "GK" } },
    { ...base, id: "a5", player: { ...player, age: 26 } },
  ];
  const { market } = toMarket({ id: "mine", budget: 500_000 }, rows, [], now);
  const result = filterListings(market, {
    position: "MF", minAge: "23", maxAge: "25", minPrice: "100", maxPrice: "120", sort: "price",
  });
  expect(result.map(({ id }) => id)).toEqual(["a2", "a1"]);
});

it("pazarda oyuncunun asıl rolü görünür ve role göre süzülür", () => {
  const rows = [
    { ...base, id: "b1", player: { ...player, position: "DF", role: "LB" } },
    { ...base, id: "b2", player: { ...player, position: "DF", role: "CB" } },
    // Rol yoksa veya mevkiyle uyuşmuyorsa mevkinin varsayılan rolü kullanılır.
    { ...base, id: "b3", player: { ...player, position: "FW", role: "CB" } },
  ];
  const { market } = toMarket({ id: "mine", budget: 500_000 }, rows, [], now);
  expect(market.map(({ player: { role } }) => role)).toEqual(["LB", "CB", "ST"]);
  const all = { minAge: "", maxAge: "", minPrice: "", maxPrice: "", sort: "end" };
  expect(filterListings(market, { ...all, position: "LB" }).map(({ id }) => id)).toEqual(["b1"]);
  expect(filterListings(market, { ...all, position: "DF" }).map(({ id }) => id)).toEqual(["b1", "b2"]);
});

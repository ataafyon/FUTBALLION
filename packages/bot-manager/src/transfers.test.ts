import { defaultRoleForPosition, STARTING_ATTRIBUTES, type Player, type Position } from "@futballion/shared";
import type { Auction } from "@futballion/transfer";
import { marketValue, suggestedStartPrice } from "@futballion/valuation";
import { describe, expect, it } from "vitest";
import { botBids, botListings } from "./index";

const club = { id: "yelkent" };
const now = new Date("2026-11-28T12:00:00Z");

function player(id: string, position: Position, clubId = club.id): Player {
  return {
    id, position, role: defaultRoleForPosition(position), clubId, firstName: "Aydın", lastName: "Yelova",
    age: 24, shirtNumber: 1, appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
    attributes: { ...STARTING_ATTRIBUTES }, condition: 100, morale: 70,
    injury: null, suspensionMatches: 0, yellowCards: 0, salary: 0, contractYears: 1,
  };
}

function squad(keepers = 3, defenders = 8, midfielders = 8, forwards = 6): Player[] {
  const positions: Position[] = [
    ...Array<Position>(keepers).fill("GK"),
    ...Array<Position>(defenders).fill("DF"),
    ...Array<Position>(midfielders).fill("MF"),
    ...Array<Position>(forwards).fill("FW"),
  ];
  return positions.map((position, index) => player(String(index), position));
}

function auction(player: Player, startPrice = 100): Auction {
  return {
    id: player.id, playerId: player.id, sellerClubId: player.clubId, startPrice,
    endsAt: "2026-11-28T13:00:00Z", bids: [],
  };
}

describe("botListings", () => {
  it("25 kişilik dengesiz kadroda fazla mevkinin en düşük puanlı oyuncusunu önerir", () => {
    const players = squad(2, 9);
    const defender = players[2]!;
    defender.attributes.tackling = 1;
    expect(botListings(club, players, 7)).toEqual([{
      playerId: defender.id, sellerClubId: club.id, startPrice: suggestedStartPrice(defender),
    }]);
  });

  it("dengeli kadroyu ve sezon içi alt sınırdaki kadroyu korur", () => {
    expect(botListings(club, squad(), 7)).toEqual([]);
    expect(botListings(club, squad(3, 9, 5, 1), 7)).toEqual([]);
  });

  it("kalabalık kadroda aynı tohumla aynı satış önerisini verir", () => {
    const players = squad(3, 8, 8, 7);
    const listings = botListings(club, players, 7);
    expect(listings).toHaveLength(1);
    expect(botListings(club, players, 7)).toEqual(listings);
  });
});

describe("botBids", () => {
  const keeper = player("keeper", "GK", "kumyaka");
  const defender = player("defender", "DF", "kumyaka");

  it("kalecisi eksikse daha ucuz bir defans yerine önce kaleciye teklif verir", () => {
    const market = [auction(defender, 50), auction(keeper, 100)];
    const players = [...squad(1, 7), keeper, defender];
    const bids = botBids(club, players, 250, market, now, 7);
    expect(bids.map(({ playerId }) => playerId)).toEqual([keeper.id]);
    expect(market.every(({ bids }) => bids.length === 0)).toBe(true);
  });

  it("mevcut blokelerle birlikte bütçenin yüzde 40'ını aşmaz", () => {
    const secondKeeper = player("keeper-2", "GK", "kumyaka");
    const leadingAuction = {
      ...auction(defender),
      bids: [{ clubId: club.id, amount: 120, at: now.toISOString() }],
    };
    const bids = botBids(club, [...squad(1, 7), keeper, secondKeeper, defender], 500,
      [leadingAuction, auction(keeper, 80), auction(secondKeeper, 80)], now, 7);
    expect(bids).toHaveLength(1);
    expect(bids[0]?.bids).toEqual([{ clubId: club.id, amount: 80, at: now.toISOString() }]);
  });

  it("kendi oyuncusuna, süresi geçmiş veya piyasa sınırını aşan ilana teklif vermez", () => {
    const players = [...squad(1), keeper];
    const ownKeeper = players[0]!;
    const cap = Math.floor(marketValue(keeper) * 1.2);
    const market = [
      auction(ownKeeper),
      { ...auction(keeper), endsAt: now.toISOString() },
      auction(keeper, cap + 1),
    ];
    expect(botBids(club, players, 10 * cap, market, now, 7)).toEqual([]);
  });

  it("asgari geçerli teklifi verir ve son dakikadaki süre uzatmasını korur", () => {
    const listing = {
      ...auction(keeper),
      endsAt: "2026-11-28T12:02:00Z",
      bids: [{ clubId: "kayiyel", amount: 101, at: now.toISOString() }],
    };
    const result = botBids(club, [...squad(1), keeper], 1_000, [listing], now, 7);
    expect(result[0]?.bids.at(-1)?.amount).toBe(107);
    expect(result[0]?.endsAt).toBe("2026-11-28T12:07:00.000Z");
  });

  it("aynı tohumla eşit fiyatlı ilanlardan aynı kaleciyi seçer", () => {
    const secondKeeper = player("keeper-2", "GK", "kumyaka");
    const players = [...squad(2), keeper, secondKeeper];
    const market = [auction(keeper), auction(secondKeeper)];
    const bids = botBids(club, players, 1_000, market, now, 7);
    expect(bids).toHaveLength(1);
    expect(botBids(club, players, 1_000, market, now, 7)).toEqual(bids);
  });
});

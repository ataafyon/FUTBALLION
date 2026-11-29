// Adil oyun (GAME_DESIGN §0): "Botlar da aynı kurallarla oynar, fazladan bilgileri yoktur."
// Bot kararları yalnızca bir insan menajerin de görebildiği bilgiyi kullanabilir:
// - Görünür: dünyadaki tüm oyuncular ve kulüpler, açık artırmalar ve teklifler (RLS: "üye okur").
// - Gizli: rakibin taktiği, maç seed'i ve sonucu, başka kulübün antrenman planı.
// Bu dosya, bot fonksiyonlarının girdilerini kilitler. Yeni bir girdi eklemek bilinçli bir karar olmalı.
import { defaultRoleForPosition, STARTING_ATTRIBUTES, type Club, type Formation, type Player, type Position } from "@futballion/shared";
import type { Auction, Bid } from "@futballion/transfer";
import { describe, expect, expectTypeOf, it } from "vitest";
import * as botManager from "./index";
import { botBids, botListings, chooseLineup, chooseTactic, selectFormation } from "./index";

describe("bot fonksiyonlarının girdileri", () => {
  it("dışa açılan bot kararları sadece bunlar (yenisi eklenirse bu listeyi ve girdilerini gözden geçir)", () => {
    expect(Object.keys(botManager).sort()).toEqual([
      "arrangeSlots", "bestSlotPlayer", "botBids", "botListings", "canPlaySlot", "chooseLineup", "chooseTactic",
      "isAvailable", "naturalRole", "selectFormation", "toSimulationLineup",
    ]);
  });

  it("imzalar gizli bilgi (rakip taktiği, maç seed'i, başka kulübün bütçesi) almaz", () => {
    // Taktik seçimi: kendi gücü, rakibin gücü (kadrosundan herkesin hesaplayabileceği) ve botun kendi zarı.
    expectTypeOf(chooseTactic).parameters.toEqualTypeOf<[number, number, number]>();
    // İlk 11: sadece kendi oyuncuları ve diziliş.
    expectTypeOf(chooseLineup).parameters.toEqualTypeOf<[readonly Player[], Formation]>();
    expectTypeOf(selectFormation).parameters.toEqualTypeOf<[readonly Player[]]>();
    // Transfer: kulübün sadece kimliği, görünür oyuncular, KENDİ bütçesi, açık artırmalar.
    expectTypeOf(botListings).parameters.toEqualTypeOf<[Pick<Club, "id">, readonly Player[], number]>();
    expectTypeOf(botBids).parameters
      .toEqualTypeOf<[Pick<Club, "id">, readonly Player[], number, readonly Auction[], Date, number]>();
  });
});

// --- Çalışırken hangi alanlar okunuyor? ---
// Girdileri, okunan her alanı kaydeden bir Proxy ile sarıyoruz ve içlerine gizli alanlar koyuyoruz.
// Bot kodu gizli bir alanı doğrudan okursa test kırmızı olur.
const HIDDEN = { opponentTactic: { formation: "4-4-2" }, matchSeed: 123_456, trainingPlan: "attack" };

const PLAYER_FIELDS: readonly (keyof Player)[] = [
  "id", "clubId", "firstName", "lastName", "position", "role", "age", "shirtNumber", "appearance", "attributes",
  "condition", "morale", "injury", "suspensionMatches", "yellowCards", "salary", "contractYears",
];
const AUCTION_FIELDS: readonly (keyof Auction)[] = ["id", "playerId", "sellerClubId", "startPrice", "endsAt", "bids"];
const BID_FIELDS: readonly (keyof Bid)[] = ["clubId", "amount", "at"];
// Bot kulübünden sadece kimliği okunabilir; bütçe ayrı ve sadece kendisininki verilir.
const CLUB_FIELDS: readonly (keyof Club)[] = ["id"];

type Reads = Record<"player" | "club" | "auction" | "bid", Set<string>>;

function newReads(): Reads {
  return { player: new Set(), club: new Set(), auction: new Set(), bid: new Set() };
}

function tracked<T extends object>(value: T, kind: keyof Reads, reads: Reads): T {
  // Gizli alanlar "görünmez" (enumerable: false): nesneyi olduğu gibi kopyalamak okuma sayılmaz,
  // ama `x.matchSeed` gibi doğrudan okuma kaydedilir.
  const target = { ...value };
  for (const [key, hidden] of Object.entries(HIDDEN)) {
    Object.defineProperty(target, key, { value: hidden, enumerable: false });
  }
  return new Proxy(target, {
    get(target, key, receiver) {
      if (typeof key === "string") reads[kind].add(key);
      return Reflect.get(target, key, receiver) as unknown;
    },
  }) as T;
}

function expectOnly(reads: Set<string>, allowed: readonly string[]) {
  const extra = [...reads].filter((key) => !allowed.includes(key));
  expect(extra, `izin verilmeyen alan okundu: ${extra.join(", ")}`).toEqual([]);
}

function player(id: string, clubId: string, position: Position): Player {
  return {
    id, clubId, position, role: defaultRoleForPosition(position), firstName: "Ayın", lastName: "Yelova", age: 24, shirtNumber: 1,
    appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
    attributes: { ...STARTING_ATTRIBUTES }, condition: 100, morale: 70,
    injury: null, suspensionMatches: 0, yellowCards: 0, salary: 0, contractYears: 3,
  };
}

function squad(clubId: string, counts: Record<Position, number>): Player[] {
  return (Object.entries(counts) as [Position, number][]).flatMap(([position, count]) =>
    Array.from({ length: count }, (_, index) => player(`${clubId}-${position}-${index}`, clubId, position)));
}

describe("bot sadece görünür alanları okur", () => {
  const now = new Date("2026-12-01T12:00:00Z");

  it("chooseLineup", () => {
    const reads = newReads();
    const players = squad("bot", { GK: 3, DF: 8, MF: 8, FW: 6 }).map((p) => tracked(p, "player", reads));
    expect(chooseLineup(players, "4-4-2")).toHaveLength(11);
    expect(selectFormation(players).slots).toHaveLength(11);
    expectOnly(reads.player, PLAYER_FIELDS);
  });

  it("botListings", () => {
    const reads = newReads();
    // Fazla forvet: bot bir forvet satışa çıkarır.
    const players = squad("bot", { GK: 3, DF: 8, MF: 8, FW: 8 }).map((p) => tracked(p, "player", reads));
    const club = tracked({ id: "bot", name: "Gizli", budget: 9_999_999 }, "club", reads);
    expect(botListings(club, players, 1)).toHaveLength(1);
    expectOnly(reads.player, PLAYER_FIELDS);
    expectOnly(reads.club, CLUB_FIELDS);
  });

  it("botBids", () => {
    const reads = newReads();
    // Botun kalecisi eksik; başka kulübün kalecisi açık artırmada ve bir rakip teklif vermiş.
    const own = squad("bot", { GK: 1, DF: 8, MF: 8, FW: 6 });
    const forSale = player("rival-GK-9", "rival", "GK");
    const players = [...own, forSale].map((p) => tracked(p, "player", reads));
    const bid = tracked({ clubId: "other", amount: 10_000, at: "2026-12-01T10:00:00Z" }, "bid", reads);
    const auction = tracked({
      id: "a1", playerId: forSale.id, sellerClubId: "rival", startPrice: 5_000,
      endsAt: "2026-12-02T12:00:00Z", bids: [bid],
    }, "auction", reads);
    const club = tracked({ id: "bot", name: "Gizli", budget: 1 }, "club", reads);

    expect(botBids(club, players, 500_000, [auction], now, 1)).toHaveLength(1);
    expectOnly(reads.player, PLAYER_FIELDS);
    expectOnly(reads.club, CLUB_FIELDS);
    expectOnly(reads.auction, AUCTION_FIELDS);
    expectOnly(reads.bid, BID_FIELDS);
  });

  it("chooseTactic sadece verilen sayılara bakar: aynı girdi her zaman aynı karar", () => {
    for (const seed of [1, 2, 3, 99]) {
      expect(chooseTactic(60, 55, seed)).toEqual(chooseTactic(60, 55, seed));
    }
  });
});

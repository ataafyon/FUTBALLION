import { STARTING_ATTRIBUTES, type Player } from "@futballion/shared";
import type { Auction } from "@futballion/transfer";
import { marketValue } from "@futballion/valuation";
import { describe, expect, it } from "vitest";
import {
  bidGuard,
  suspiciousAccounts,
  suspiciousTransfers,
  valuationsFor,
  type AccountSession,
  type Transfer,
} from "./index";

const VALUE = 100_000;
const values = new Map([["p1", VALUE], ["p2", VALUE], ["p3", VALUE]]);

function transfer(id: string, overrides: Partial<Transfer> = {}): Transfer {
  return {
    id, playerId: "p1", sellerClubId: "A", buyerClubId: "B", price: VALUE, at: "2026-12-01T12:00:00Z",
    ...overrides,
  };
}

const kinds = (flags: { kind: string }[]) => flags.map(({ kind }) => kind);

describe("valuationsFor", () => {
  it("piyasa değerini @futballion/valuation ile hesaplar", () => {
    const player: Player = {
      id: "x", clubId: "A", firstName: "Ayın", lastName: "Yelova", position: "MF", role: "CM", age: 24, shirtNumber: 8,
      appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 }, attributes: { ...STARTING_ATTRIBUTES },
      condition: 100, morale: 70, injury: null, suspensionMatches: 0, yellowCards: 0, salary: 0, contractYears: 3,
    };
    expect(valuationsFor([player]).get("x")).toBe(marketValue(player));
  });
});

describe("suspiciousTransfers", () => {
  it("piyasa fiyatına yapılan sıradan transferleri işaretlemez", () => {
    expect(suspiciousTransfers([transfer("t1", { price: 120_000 })], values)).toEqual([]);
  });

  it("çok pahalı satışı (para aktarma) işaretler", () => {
    const [flag] = suspiciousTransfers([transfer("t1", { price: 400_000 })], values);
    expect(flag).toMatchObject({ kind: "overpriced-sale", clubIds: ["A", "B"], transferIds: ["t1"] });
    expect(flag!.message).toContain("4.0 katına");
    expect(flag!.score).toBeGreaterThan(40);
  });

  it("çok ucuz satışı (oyuncu hediye etme) işaretler; bedava satış en yüksek puanı alır", () => {
    const cheap = suspiciousTransfers([transfer("t1", { price: 30_000 })], values)[0]!;
    const free = suspiciousTransfers([transfer("t2", { price: 1 })], values)[0]!;
    expect(cheap.kind).toBe("underpriced-sale");
    expect(free.score).toBeGreaterThan(cheap.score);
    expect(free.score).toBeLessThanOrEqual(100);
  });

  it("değeri bilinmeyen oyuncuda fiyat kuralı atlanır", () => {
    expect(suspiciousTransfers([transfer("t1", { playerId: "?", price: 1 })], values)).toEqual([]);
  });

  it("aynı iki kulüp 30 gün içinde 3 kez transfer yaparsa işaretler (yön fark etmez)", () => {
    const flags = suspiciousTransfers([
      transfer("t1", { playerId: "p1", at: "2026-12-01T12:00:00Z" }),
      transfer("t2", { playerId: "p2", sellerClubId: "B", buyerClubId: "A", at: "2026-12-10T12:00:00Z" }),
      transfer("t3", { playerId: "p3", at: "2026-12-20T12:00:00Z" }),
    ], values);
    expect(flags).toEqual([expect.objectContaining({
      kind: "repeated-pair", clubIds: ["A", "B"], transferIds: ["t1", "t2", "t3"],
    })]);
  });

  it("transferler 30 günden uzun süreye yayılmışsa tekrar eden ikili sayılmaz", () => {
    const flags = suspiciousTransfers([
      transfer("t1", { playerId: "p1", at: "2026-10-01T12:00:00Z" }),
      transfer("t2", { playerId: "p2", at: "2026-11-15T12:00:00Z" }),
      transfer("t3", { playerId: "p3", at: "2026-12-30T12:00:00Z" }),
    ], values);
    expect(kinds(flags)).not.toContain("repeated-pair");
  });

  it("oyuncunun kısa sürede eski kulübüne geri satılmasını ve el değiştiren parayı işaretler", () => {
    const flags = suspiciousTransfers([
      transfer("sale", { price: 90_000, at: "2026-12-01T12:00:00Z" }),
      transfer("back", { sellerClubId: "B", buyerClubId: "A", price: 190_000, at: "2026-12-05T12:00:00Z" }),
    ], values);
    const buyback = flags.find(({ kind }) => kind === "quick-buyback");
    expect(buyback).toMatchObject({ clubIds: ["A", "B"], transferIds: ["sale", "back"] });
    expect(buyback!.message).toContain("100.000 AS");
  });

  it("değeri 0 kayıtlı oyuncunun aynı fiyata geri satışında puan sayı olarak kalır", () => {
    const flags = suspiciousTransfers([
      transfer("sale", { at: "2026-12-01T12:00:00Z" }),
      transfer("back", { sellerClubId: "B", buyerClubId: "A", at: "2026-12-05T12:00:00Z" }),
    ], new Map([["p1", 0]]));
    const buyback = flags.find(({ kind }) => kind === "quick-buyback");
    expect(buyback?.score).toBe(50);
    expect(flags.every(({ score }) => Number.isFinite(score))).toBe(true);
  });

  it("14 günden sonra geri satış işaretlenmez", () => {
    const flags = suspiciousTransfers([
      transfer("sale", { at: "2026-12-01T12:00:00Z" }),
      transfer("back", { sellerClubId: "B", buyerClubId: "A", at: "2026-12-20T12:00:00Z" }),
    ], values);
    expect(kinds(flags)).not.toContain("quick-buyback");
  });

  it("işaretler puana göre sıralı ve sonuç girdi sırasından bağımsız", () => {
    const list = [
      transfer("t1", { price: 300_000, at: "2026-12-03T12:00:00Z" }),
      transfer("t2", { playerId: "p2", price: 1, at: "2026-12-01T12:00:00Z" }),
    ];
    const flags = suspiciousTransfers(list, values);
    expect(flags.map(({ score }) => score)).toEqual([...flags.map(({ score }) => score)].sort((a, b) => b - a));
    expect(suspiciousTransfers([...list].reverse(), values)).toEqual(flags);
  });
});

describe("suspiciousAccounts", () => {
  const session = (accountId: string, overrides: Partial<AccountSession> = {}): AccountSession => ({
    accountId, worldId: "w1", clubId: `club-${accountId}`, deviceHash: `dev-${accountId}`, ipHash: `ip-${accountId}`,
    ...overrides,
  });

  it("farklı cihaz ve ağlardaki hesapları işaretlemez", () => {
    expect(suspiciousAccounts([session("u1"), session("u2")])).toEqual([]);
  });

  it("aynı cihazdan aynı dünyada iki kulüp yönetilirse yüksek puanla işaretler", () => {
    const flags = suspiciousAccounts([
      session("u1", { deviceHash: "d", ipHash: "net" }),
      session("u2", { deviceHash: "d", ipHash: "net" }),
    ]);
    expect(flags).toEqual([expect.objectContaining({
      kind: "shared-device", score: 80, accountIds: ["u1", "u2"], clubIds: ["club-u1", "club-u2"],
    })]);
  });

  it("aynı ağ (ör. aynı evdeki kardeşler) sadece düşük puanlı işaret olur", () => {
    const [flag] = suspiciousAccounts([session("u1", { ipHash: "ev" }), session("u2", { ipHash: "ev" })]);
    expect(flag).toMatchObject({ kind: "shared-network", accountIds: ["u1", "u2"] });
    expect(flag!.score).toBeLessThan(50);
    expect(flag!.message).toContain("Aynı evdeki");
  });

  it("farklı dünyalarda veya kulübü olmayan hesaplarda işaret yok; aynı hesabın tekrar oturumu sayılmaz", () => {
    expect(suspiciousAccounts([
      session("u1", { deviceHash: "d" }),
      session("u1", { deviceHash: "d" }),
      session("u2", { deviceHash: "d", worldId: "w2" }),
      session("u3", { deviceHash: "d", clubId: null }),
    ])).toEqual([]);
  });
});

describe("bidGuard", () => {
  const auction: Auction = {
    id: "a1", playerId: "p1", sellerClubId: "S", startPrice: 50_000, endsAt: "2026-12-02T12:00:00Z",
    bids: [{ clubId: "X", amount: 60_000, at: "2026-12-01T10:00:00Z" }],
  };
  const bid = { clubId: "Y", amount: 70_000, at: "2026-12-01T11:00:00Z" };

  it("sıradan bir teklifi işaretlemez", () => {
    expect(bidGuard(bid, { auction, marketValue: VALUE })).toEqual([]);
  });

  it("en yüksek teklifi zaten veren kulübün kendi teklifini yükseltmesini işaretler", () => {
    expect(kinds(bidGuard({ ...bid, clubId: "X" }, { auction }))).toEqual(["self-raise"]);
  });

  it("satıcıyla bağlantılı (aynı cihaz/ağ) kulübün teklifini yüksek puanla işaretler", () => {
    const [flag] = bidGuard(bid, { auction, linkedClubIds: new Set(["Y"]) });
    expect(flag).toMatchObject({ kind: "linked-bidder", score: 85, clubIds: ["Y", "S"] });
  });

  it("satıcıyla sık transfer yapan kulübün teklifini işaretler", () => {
    const transfers = [
      transfer("t1", { sellerClubId: "S", buyerClubId: "Y" }),
      transfer("t2", { sellerClubId: "Y", buyerClubId: "S" }),
      transfer("t3", { sellerClubId: "S", buyerClubId: "Z" }),
    ];
    const [flag] = bidGuard(bid, { auction, transfers });
    expect(flag).toMatchObject({ kind: "partner-bidder", transferIds: ["t1", "t2"] });
  });

  it("piyasa değerinin çok üstündeki teklifi işaretler; birden fazla işaret puana göre sıralanır", () => {
    const flags = bidGuard({ ...bid, amount: 300_000 }, { auction, marketValue: VALUE, linkedClubIds: new Set(["Y"]) });
    expect(kinds(flags)).toEqual(["linked-bidder", "inflated-bid"]);
  });
});

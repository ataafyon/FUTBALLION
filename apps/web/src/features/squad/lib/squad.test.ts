import { describe, expect, it } from "vitest";
import { ROLES, STARTING_ATTRIBUTE, STARTING_ATTRIBUTES, SQUAD_SIZE_AT_CREATION } from "@futballion/shared";
import { quickFillSquad } from "../../team-builder/lib/quick-fill";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import { averageAge, filterByRole, formatAverageAge, groupAverages, playerPageHref, shownAttribute, sortPlayers } from "./squad";

const players = draftToPlayers(quickFillSquad(11), "club");

describe("taslaktan oyuncuya", () => {
  it("25 oyuncu, hepsi 50 özellikle ve tam kondisyonla başlar", () => {
    expect(players).toHaveLength(SQUAD_SIZE_AT_CREATION);
    for (const p of players) {
      expect(p.attributes).toEqual(STARTING_ATTRIBUTES);
      expect(p.attributes).not.toBe(STARTING_ATTRIBUTES); // kopya, ortak nesne değil
      expect(p.condition).toBe(100);
      expect(p.clubId).toBe("club");
    }
    expect(new Set(players.map((p) => p.id)).size).toBe(SQUAD_SIZE_AT_CREATION);
  });
});

describe("kadro yardımcıları", () => {
  it("detaylı role göre sıralar", () => {
    const order = sortPlayers([...players].reverse(), "role").map((p) => p.role);
    expect([...new Set(order)]).toEqual(ROLES.filter((role) => players.some((p) => p.role === role)));
  });

  it("yaşa göre artan ve azalan sıralar, orijinal diziyi değiştirmez", () => {
    const before = players.map((p) => p.id);
    const asc = sortPlayers(players, "age").map((p) => p.age);
    const desc = sortPlayers(players, "age", true).map((p) => p.age);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    expect(players.map((p) => p.id)).toEqual(before);
  });

  it("isimleri Türkçe alfabeye göre sıralar", () => {
    const a = { ...players[0]!, firstName: "Çağrı", lastName: "A" };
    const b = { ...players[1]!, firstName: "Cem", lastName: "A" };
    const c = { ...players[2]!, firstName: "Deniz", lastName: "A" };
    expect(sortPlayers([c, a, b], "name").map((p) => p.firstName)).toEqual(["Cem", "Çağrı", "Deniz"]);
  });

  it("aynı hattaki oyuncuları detaylı role göre ayırır", () => {
    expect(filterByRole(players, "LB").map((p) => p.role)).toEqual(["LB", "LB"]);
    expect(filterByRole(players, "LWB")).toEqual([]);
    expect(filterByRole(players, "ALL")).toHaveLength(SQUAD_SIZE_AT_CREATION);
  });

  it("grup ortalamaları başlangıçta hep 50", () => {
    const avg = groupAverages(STARTING_ATTRIBUTES);
    expect(Object.values(avg).every((v) => v === STARTING_ATTRIBUTE)).toBe(true);
    expect(groupAverages({ ...STARTING_ATTRIBUTES, pace: 80, strength: 50, stamina: 50 }).physical).toBe(60);
  });

  it("antrenmanla küsuratlı olan özelliği ekranda tam sayı gösterir", () => {
    expect(shownAttribute(50.09023409506306)).toBe(50);
    expect(shownAttribute(52.5)).toBe(53);
    expect(shownAttribute(49.6)).toBe(50);
    expect(shownAttribute(50)).toBe(50);
  });

  it("ortalama yaşı bir ondalıkla verir", () => {
    expect(averageAge([])).toBe(0);
    expect(averageAge([{ ...players[0]!, age: 20 }, { ...players[1]!, age: 25 }])).toBe(22.5);
  });
});

describe("ortalama yaş biçimi", () => {
  it("Türkçe ondalık virgülle ve tek basamakla yazar", () => {
    expect(formatAverageAge(24.5)).toBe("24,5");
    expect(formatAverageAge(23)).toBe("23,0");
    expect(formatAverageAge(23.46)).toBe("23,5");
  });
});

describe("oyuncu sayfası bağlantısı", () => {
  it("oyuncunun kimliğiyle /oyuncu sayfasına gider", () => {
    expect(playerPageHref(players[0]!.id)).toBe(`/oyuncu/${players[0]!.id}`);
    expect(playerPageHref("a/b c")).toBe("/oyuncu/a%2Fb%20c");
  });
});

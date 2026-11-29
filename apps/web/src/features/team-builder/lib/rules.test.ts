import { describe, expect, it } from "vitest";
import { SQUAD_SIZE_AT_CREATION } from "@futballion/shared";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { QUICK_FILL_DISTRIBUTION, quickFillSquad } from "./quick-fill";
import {
  countByPosition,
  nextFreeShirtNumber,
  suggestShortName,
  validateClubDraft,
  validateClubInfo,
  validateSquad,
} from "./rules";
import { draftToPlayers } from "./to-players";
import type { ClubDraft } from "./types";

function validDraft(): ClubDraft {
  return {
    name: "Yıldızspor",
    shortName: "YLD",
    crest: DEFAULT_CREST,
    primaryColor: "#0b3d2e",
    secondaryColor: "#a6ff4d",
    players: quickFillSquad(1),
  };
}

describe("oyuncu modeli", () => {
  it("eski mevkiden rol türetir ve verilen rolün hattını kullanır", () => {
    const player = validDraft().players[0]!;
    const players = draftToPlayers([
      { ...player, position: "DF" },
      { ...player, position: "DF", role: "AM" },
    ], "kulup");
    expect(players.map(({ position, role }) => [position, role])).toEqual([
      ["DF", "CB"], ["MF", "AM"],
    ]);
  });
});

describe("hızlı doldur", () => {
  it("tam 25 oyuncu, istenen mevki dağılımı ve geçerli kadro üretir", () => {
    const players = quickFillSquad(7);
    expect(players).toHaveLength(SQUAD_SIZE_AT_CREATION);
    expect(countByPosition(players)).toEqual(QUICK_FILL_DISTRIBUTION);
    expect(validateSquad(players)).toEqual([]);
  });

  it("aynı seed ile aynı kadroyu üretir", () => {
    expect(quickFillSquad(3)).toEqual(quickFillSquad(3));
  });
});

describe("kulüp kuralları", () => {
  it("geçerli taslakta hata yok", () => {
    expect(validateClubDraft(validDraft())).toEqual([]);
  });

  it("24 veya 26 oyuncu kabul edilmez", () => {
    const d = validDraft();
    expect(validateSquad(d.players.slice(0, 24)).some((i) => i.field === "squad")).toBe(true);
    const extra = { ...d.players[0]!, key: "x", shirtNumber: 99 };
    expect(validateSquad([...d.players, extra]).some((i) => i.field === "squad")).toBe(true);
  });

  it("en az 2 kaleci gerekir", () => {
    const players = quickFillSquad(1).map((p) => (p.position === "GK" ? { ...p, position: "DF" as const } : p));
    players[0] = { ...players[0]!, position: "GK" };
    expect(validateSquad(players).some((i) => i.message.includes("kaleci"))).toBe(true);
  });

  it("yaş 17–34 dışında olamaz", () => {
    const players = quickFillSquad(1);
    players[0] = { ...players[0]!, age: 16 };
    players[1] = { ...players[1]!, age: 35 };
    const issues = validateSquad(players);
    expect(issues.filter((i) => i.message.startsWith("Yaş"))).toHaveLength(2);
  });

  it("aynı forma numarası iki oyuncuda olamaz", () => {
    const players = quickFillSquad(1);
    players[1] = { ...players[1]!, shirtNumber: players[0]!.shirtNumber };
    expect(validateSquad(players).some((i) => i.message.includes("numarası başka"))).toBe(true);
  });

  it("kulüp adı ve kısaltma kontrol edilir", () => {
    expect(validateClubInfo({ name: "AB", shortName: "YLD" })).toHaveLength(1);
    expect(validateClubInfo({ name: "Yıldızspor", shortName: "yl" })).toHaveLength(1);
    expect(validateClubInfo({ name: "Güneşspor", shortName: "GÜN" })).toEqual([]);
  });

  it("kısaltma önerisi Türkçe büyük harf kurallarına uyar", () => {
    expect(suggestShortName("ışıkspor")).toBe("IŞI");
    expect(suggestShortName("İzmir Yıldız")).toBe("İZM");
  });

  it("boştaki ilk forma numarasını bulur", () => {
    const players = quickFillSquad(1).filter((p) => p.shirtNumber !== 4);
    expect(nextFreeShirtNumber(players)).toBe(4);
  });
});

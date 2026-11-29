import { describe, expect, it, vi } from "vitest";
import { SQUAD_SIZE_AT_CREATION, type Role } from "@futballion/shared";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { generateBotClub } from "@futballion/worldgen";
import { countByRole } from "../../squad/lib/squad";
import { quickFillSquad } from "./quick-fill";
import {
  nextFreeShirtNumber,
  suggestShortName,
  validateClubDraft,
  validateClubInfo,
  validateSquad,
} from "./rules";
import { loadDraft } from "./storage";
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
  it("seçilen rolü korur ve rolün hattını kullanır", () => {
    const player = validDraft().players[0]!;
    const players = draftToPlayers([
      { ...player, role: "LB" },
      { ...player, role: "AM" },
    ], "kulup");
    expect(players.map(({ position, role }) => [position, role])).toEqual([
      ["DF", "LB"], ["MF", "AM"],
    ]);
  });
});

it("eski taslakları okur ve kayıtlı detaylı rolü korur", () => {
  const { role: kaleci, ...legacyPlayer } = validDraft().players[0]!;
  expect(kaleci).toBe("GK");
  vi.stubGlobal("window", {
    localStorage: {
      getItem: () => JSON.stringify({
        players: [{ ...legacyPlayer, position: "DF" }, { ...legacyPlayer, role: "LB" }],
      }),
    },
  });
  try {
    expect(loadDraft()?.players?.map((player) => player.role)).toEqual(["CB", "LB"]);
  } finally {
    vi.unstubAllGlobals();
  }
});

describe("hızlı doldur", () => {
  it("tam 25 oyuncu, botlarla aynı rol dağılımı ve geçerli kadro üretir", () => {
    const players = quickFillSquad(7);
    expect(players).toHaveLength(SQUAD_SIZE_AT_CREATION);
    const bot = generateBotClub({ id: "bot", worldId: "dunya", leagueId: "lig", seed: 7, startingBudget: 500_000 });
    expect(countByRole(players)).toEqual(countByRole(bot.players));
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
    const players = quickFillSquad(1).map((p) => (p.role === "GK" ? { ...p, role: "CB" as const } : p));
    players[0] = { ...players[0]!, role: "GK" };
    expect(validateSquad(players).some((i) => i.message.includes("kaleci"))).toBe(true);
  });

  it("tanımsız rolü reddeder", () => {
    const players = quickFillSquad(1);
    players[2] = { ...players[2]!, role: "X" as Role };
    expect(validateSquad(players)).toContainEqual({
      field: `player:${players[2]!.key}`, message: "Geçerli bir oyuncu rolü seç.",
    });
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

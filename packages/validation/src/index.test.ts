import { MIN_GOALKEEPERS_AT_CREATION, SQUAD_SIZE_AT_CREATION, STARTING_ATTRIBUTES } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { validateClubPayload, validateSquadPayload } from "./index";

const club = { name: "Aytozu Gücü", shortName: "AYĞ" };
const crest = {
  type: "designed",
  shape: "shield",
  pattern: "solid",
  symbol: "star",
  primaryColor: "#0b3d2e",
  secondaryColor: "#1f7a4e",
  accentColor: "#a6ff4d",
  text: "",
};
const appearance = { skinTone: 0, hairStyle: 7, hairColor: 5, face: 5 };

function squad() {
  return Array.from({ length: SQUAD_SIZE_AT_CREATION }, (_, index) => ({
    firstName: "Ayçın",
    lastName: "Gökizi",
    position: index < MIN_GOALKEEPERS_AT_CREATION ? "GK" : "DF",
    age: index % 2 === 0 ? 17 : 34,
    shirtNumber: index + 1,
    appearance: { ...appearance },
    attributes: { ...STARTING_ATTRIBUTES },
  }));
}

function expectIssue(result: ReturnType<typeof validateClubPayload>, field: string) {
  expect(result).toMatchObject({
    ok: false,
    issues: expect.arrayContaining([expect.objectContaining({ field, message: expect.any(String) })]),
  });
}

describe("validateClubPayload", () => {
  it("geçerli kulüp bilgilerini ve iki logo türünü kabul eder", () => {
    expect(validateClubPayload(club)).toEqual({ ok: true });
    expect(validateClubPayload({ ...club, crest, primaryColor: "#0B3D2E" })).toEqual({ ok: true });
    expect(validateClubPayload({ ...club, crest: { type: "uploaded", url: "/armalar/aytozu.png" } }))
      .toEqual({ ok: true });
  });

  it.each([
    [null, "club"],
    [{ ...club, name: 123 }, "name"],
    [{ ...club, name: " Ay " }, "name"],
    [{ ...club, name: "A".repeat(25) }, "name"],
    [{ ...club, name: "Aytozu!" }, "name"],
    [{ ...club, shortName: "ayğ" }, "shortName"],
    [{ ...club, shortName: "AYĞX" }, "shortName"],
    [{ ...club, shortName: "AYĞ\n" }, "shortName"],
    [{ ...club, shortName: ["AYĞ"] }, "shortName"],
    [{ ...club, budget: 500 }, "budget"],
    [{ ...club, primaryColor: "#abc" }, "primaryColor"],
    [{ ...club, crest: { ...crest, pattern: "dots" } }, "crest.pattern"],
    [{ ...club, crest: { ...crest, extra: true } }, "crest.extra"],
    [{ ...club, crest: { type: "uploaded", url: 123 } }, "crest.url"],
    [{ ...club, crest: { type: "other" } }, "crest.type"],
  ] as const)("geçersiz alana hata ekler (%j, %s)", (payload, field) => {
    expectIssue(validateClubPayload(payload), field);
  });
});

describe("ayrık yazılmış (NFD) Türkçe harfler", () => {
  it("kulüp ve oyuncu adlarında birleşik yazılmış gibi kabul edilir", () => {
    expect("Gül".normalize("NFD")).not.toBe("Gül");
    expect(validateClubPayload({ ...club, name: "Gülşen Spor".normalize("NFD") })).toEqual({ ok: true });
    const players = squad();
    players[0] = { ...players[0]!, firstName: "Gül".normalize("NFD"), lastName: "Öztürk".normalize("NFD") };
    expect(validateSquadPayload(players)).toEqual({ ok: true });
  });
});

describe("validateSquadPayload", () => {
  it("geçerli 25 kişilik kadroyu kabul eder", () => {
    expect(validateSquadPayload(squad())).toEqual({ ok: true });
  });

  it.each([24, 26])("%i oyuncuyu reddeder", (size) => {
    const players = squad();
    expectIssue(validateSquadPayload(size === 24 ? players.slice(1) : [...players, players[0]]), "squad");
  });

  it("liste olmayan girdiyi ve eksik oyuncuyu reddeder", () => {
    expectIssue(validateSquadPayload({}), "squad");
    const players = squad();
    delete players[0];
    expectIssue(validateSquadPayload(players), "players.0");
  });

  it("tek kaleciyi reddeder", () => {
    const [, ...players] = squad();
    expectIssue(validateSquadPayload([{ ...players[0], position: "DF", shirtNumber: 1 }, ...players]), "squad");
  });

  it.each([
    [{ firstName: "A" }, "firstName"],
    [{ firstName: "Ayçın1" }, "firstName"],
    [{ lastName: "A".repeat(21) }, "lastName"],
    [{ lastName: ["Gökizi"] }, "lastName"],
    [{ age: 16 }, "age"],
    [{ age: 35 }, "age"],
    [{ age: 17.5 }, "age"],
    [{ age: "17" }, "age"],
    [{ position: "CF" }, "position"],
    [{ shirtNumber: 0 }, "shirtNumber"],
    [{ shirtNumber: 100 }, "shirtNumber"],
    [{ shirtNumber: 1.5 }, "shirtNumber"],
    [{ shirtNumber: "1" }, "shirtNumber"],
    [{ shirtNumber: 2 }, "shirtNumber"],
    [{ attributes: { ...STARTING_ATTRIBUTES, passing: 51 } }, "attributes.passing"],
    [{ attributes: { ...STARTING_ATTRIBUTES, passing: "50" } }, "attributes.passing"],
    [{ attributes: { ...STARTING_ATTRIBUTES, extra: 50 } }, "attributes.extra"],
    [{ attributes: {} }, "attributes.passing"],
    [{ attributes: null }, "attributes"],
    [{ appearance: { ...appearance, face: 6 } }, "appearance.face"],
    [{ appearance: { ...appearance, hairColor: 1.5 } }, "appearance.hairColor"],
    [{ appearance: { ...appearance, shoes: 1 } }, "appearance.shoes"],
    [{ salary: 10 }, "salary"],
  ] as const)("geçersiz oyuncu alanına hata ekler (%j, %s)", (patch, field) => {
    const [first, ...rest] = squad();
    // Tekrarlanan forma numarasında hata ikinci karşılaşılan oyuncuya yazılır.
    const index = "shirtNumber" in patch && patch.shirtNumber === 2 ? 1 : 0;
    expectIssue(validateSquadPayload([{ ...first, ...patch }, ...rest]), `players.${index}.${field}`);
  });
});

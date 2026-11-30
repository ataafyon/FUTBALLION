import { STARTING_ATTRIBUTES, type Player } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import type { SavedClub } from "../../team-builder/lib/storage";
import { buildJoinPayload, normalizeInviteCode } from "./payload";

describe("normalizeInviteCode", () => {
  it("normalizes surrounding whitespace and ASCII lowercase", () => {
    expect(normalizeInviteCode("  a1bc2z ")).toBe("A1BC2Z");
  });

  it.each(["", "ABC12", "ABC1234", "ABC 12", "İBC123", "ßBC12", "ABC-12"])(
    "rejects invalid code %s",
    (code) => expect(normalizeInviteCode(code)).toBeNull(),
  );
});

it("sends the locally saved club and roster without local IDs or mutable player state", () => {
  const player: Player = {
    id: "local-player", clubId: "local-club", firstName: "Ilgın", lastName: "Gökçizgi",
    position: "GK", role: "GK", age: 20, shirtNumber: 1,
    appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
    attributes: { ...STARTING_ATTRIBUTES },
    condition: 90, morale: 60, injury: null, suspensionMatches: 0, yellowCards: 0,
    salary: 100, contractYears: 2,
  };
  const club: SavedClub = {
    id: "local-club", name: "Gökçizgi FK", shortName: "GÇF", createdAt: "2026-11-28",
    crest: { type: "uploaded", url: "data:image/png;base64,AAAA" },
    kits: { home: { primary: "#0b3d2e", secondary: "#1f7a4e" } },
    players: Array.from({ length: 25 }, (_, index) => ({ ...player, shirtNumber: index + 1 })),
  };
  const payload = buildJoinPayload(club);
  expect(payload.p_club).toEqual({ name: club.name, short_name: club.shortName, crest: club.crest, kits: club.kits });
  expect(payload.p_players).toHaveLength(25);
  expect(payload.p_players[24]).toEqual({
    first_name: player.firstName, last_name: player.lastName, position: "GK", role: "GK", age: 20,
    shirt_number: 25, appearance: player.appearance, attributes: STARTING_ATTRIBUTES,
  });
});

it("takım kurmada seçilen ayrıntılı rolü (ör. sol bek) sunucuya gönderir", () => {
  const leftBack: Player = {
    id: "p", clubId: "c", firstName: "Ilgın", lastName: "Gökçizgi", position: "DF", role: "LB", age: 22, shirtNumber: 3,
    appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 }, attributes: { ...STARTING_ATTRIBUTES },
    condition: 100, morale: 70, injury: null, suspensionMatches: 0, yellowCards: 0, salary: 0, contractYears: 3,
  };
  const club: SavedClub = {
    id: "c", name: "Gökçizgi FK", shortName: "GÇF", createdAt: "2026-11-28",
    crest: { type: "uploaded", url: "data:image/png;base64,AAAA" },
    kits: { home: { primary: "#0b3d2e", secondary: "#1f7a4e" } },
    players: [leftBack, { ...leftBack, role: "RW", position: "FW" }],
  };
  expect(buildJoinPayload(club).p_players.map(({ role, position }) => [role, position]))
    .toEqual([["LB", "DF"], ["RW", "FW"]]);
});

import { STARTING_ATTRIBUTES } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { draftToPlayers } from "./to-players";
import type { PlayerDraft } from "./types";

const appearance = { skinTone: 1, hairStyle: 2, hairColor: 3, face: 4 };
const draft: PlayerDraft = {
  key: "taslak-1", firstName: "  Ada ", lastName: " Kaya  ", role: "LB", age: 21, shirtNumber: 3, appearance,
};

describe("draftToPlayers", () => {
  it("taslağı eşit başlangıçlı tam oyuncuya çevirir", () => {
    const [player] = draftToPlayers([draft], "kulup");
    expect(player).toMatchObject({
      id: "kulup-p1", clubId: "kulup", firstName: "Ada", lastName: "Kaya",
      role: "LB", position: "DF", age: 21, shirtNumber: 3,
      condition: 100, morale: 70, injury: null, suspensionMatches: 0, yellowCards: 0,
    });
    expect(player!.attributes).toEqual(STARTING_ATTRIBUTES);
    expect(player!.attributes).not.toBe(STARTING_ATTRIBUTES);
    expect(player!.appearance).toEqual(appearance);
    expect(player!.appearance).not.toBe(appearance);
  });

  it("eski taslaklarda rolü mevkiden türetir ve sıra numarasıyla id verir", () => {
    const { role: _role, ...rest } = draft;
    const players = draftToPlayers([draft, { ...rest, position: "GK" }], "kulup");
    expect(players.map(({ id }) => id)).toEqual(["kulup-p1", "kulup-p2"]);
    expect(players[1]).toMatchObject({ role: "GK", position: "GK" });
  });
});

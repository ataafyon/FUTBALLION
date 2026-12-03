import { PLAYER_MAX_AGE, PLAYER_MIN_AGE, type Role } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { SHIRT_MAX, SHIRT_MIN, validatePlayer } from "./rules";
import type { PlayerDraft } from "./types";

const player: PlayerDraft = {
  key: "o1", firstName: "Ada", lastName: "Kaya", role: "CM", age: 22, shirtNumber: 8,
  appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
};

describe("validatePlayer", () => {
  it("geçerli oyuncuda hata vermez", () => {
    expect(validatePlayer(player)).toEqual([]);
    expect(validatePlayer({ ...player, age: PLAYER_MIN_AGE, shirtNumber: SHIRT_MIN })).toEqual([]);
    expect(validatePlayer({ ...player, age: PLAYER_MAX_AGE, shirtNumber: SHIRT_MAX })).toEqual([]);
  });

  it("rol, yaş ve forma numarası hatalarını Türkçe bildirir", () => {
    expect(validatePlayer({ ...player, role: "XX" as Role })).toEqual(["Geçerli bir oyuncu rolü seç."]);
    const age = `Yaş ${PLAYER_MIN_AGE}–${PLAYER_MAX_AGE} arası olmalı.`;
    expect(validatePlayer({ ...player, age: PLAYER_MIN_AGE - 1 })).toEqual([age]);
    expect(validatePlayer({ ...player, age: 20.5 })).toEqual([age]);
    const shirt = `Forma numarası ${SHIRT_MIN}–${SHIRT_MAX} arası olmalı.`;
    expect(validatePlayer({ ...player, shirtNumber: SHIRT_MAX + 1 })).toEqual([shirt]);
    expect(validatePlayer({ ...player, shirtNumber: Number.NaN })).toEqual([shirt]);
  });

  it("isim ve soyisim hatalarını ayrı ayrı bildirir", () => {
    const errors = validatePlayer({ ...player, firstName: "", lastName: "" });
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatch(/İsim/);
    expect(errors[1]).toMatch(/Soyisim/);
  });
});

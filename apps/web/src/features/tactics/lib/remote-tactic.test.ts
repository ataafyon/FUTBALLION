import { describe, expect, it } from "vitest";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import { autoLineup, createTactic } from "./lineup";
import { toTactic, validateRemoteTactic } from "./remote-tactic";

const clubId = "test-club";
const players = draftToPlayers(Array.from({ length: 13 }, (_, index) => ({
  key: String(index), firstName: "Oyuncu", lastName: String(index + 1),
  position: index === 0 ? "GK" : "DF", age: 23, shirtNumber: index + 1,
  appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
})), clubId);
const tactic = {
  ...autoLineup(createTactic(clubId), players),
  substitutes: [players[12].id],
};
const row = {
  club_id: clubId,
  formation: tactic.formation,
  starting_eleven: tactic.startingEleven,
  substitutes: tactic.substitutes,
  instructions: { ...tactic.instructions, tempo: "high" as const },
};

describe("veritabanı taktiği", () => {
  it("dizilişi, oyuncu sırasını, yedekleri ve talimatları ekran modeline aktarır", () => {
    expect(toTactic(row, clubId, players)).toEqual({ ...tactic, instructions: row.instructions });
  });

  it("başka kulübün kaydını ve geçersiz dizilişi reddeder", () => {
    expect(toTactic({ ...row, club_id: "other" }, clubId, players)).toBeNull();
    expect(toTactic({ ...row, formation: "1-9" }, clubId, players)).toBeNull();
  });

  it("geçerli bir ilk 11'i kabul eder", () => {
    expect(validateRemoteTactic(tactic, clubId, players)).toEqual({ tactic });
  });

  it("boş yuvası olan ilk 11'i reddeder", () => {
    const startingEleven = [...tactic.startingEleven.slice(0, 10), ""];
    expect(validateRemoteTactic({ ...tactic, startingEleven }, clubId, players))
      .toEqual({ error: "İlk 11'de tam 11 oyuncu olmalı." });
  });

  it("kaleci sadece yedeklerdeyse taktiği reddeder", () => {
    const startingEleven = players.slice(1, 12).map((player) => player.id);
    expect(validateRemoteTactic({ ...tactic, startingEleven, substitutes: [players[0].id] }, clubId, players))
      .toEqual({ error: "Dizilişi ve oyuncu seçimlerini kontrol et. Kaleci sadece ilk yere konabilir." });
  });

  it("başka kulübün oyuncusunu ve yinelenen seçimi reddeder", () => {
    expect(validateRemoteTactic({ ...tactic, substitutes: ["unknown"] }, clubId, players)).toHaveProperty("error");
    expect(validateRemoteTactic({ ...tactic, substitutes: [players[0].id] }, clubId, players)).toHaveProperty("error");
  });
});

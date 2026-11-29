import { FORMATIONS, FORMATION_SLOTS, type Player } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import { assignStarter, autoLineup, changeFormation, createTactic, getSlots, pitchCoverage, toggleSubstitute, validateTactic } from "./lineup";

const clubId = "test-club";
const players = draftToPlayers(
  getSlots("4-4-2").concat(getSlots("4-4-2")).map(({ position }, index) => ({
    key: String(index), firstName: "Oyuncu", lastName: String(index + 1),
    position, age: 23, shirtNumber: index + 1,
    appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
  })), clubId,
);

describe("taktik dizilimi", () => {
  it.each(FORMATIONS)("her dizilişte 11 ayrı yuva oluşturur (%s)", (formation) => {
    const slots = getSlots(formation);
    expect(slots).toHaveLength(11);
    expect(slots.map(({ role, zone }) => ({ role, zone }))).toEqual(FORMATION_SLOTS[formation]);
    expect(slots[0].position).toBe("GK");
    expect(new Set(slots.map(({ x, y }) => `${x},${y}`)).size).toBe(11);
    expect(slots.every(({ x, y }) => x > 0 && x < 100 && y > 0 && y < 100)).toBe(true);
  });

  it("4-2-3-1 orta sahasını iki ayrı hatta dizer", () => {
    const midfield = getSlots("4-2-3-1").filter(({ position }) => position === "MF");
    expect(midfield.map(({ y }) => midfield.filter((slot) => slot.y === y).length)).toEqual([2, 2, 3, 3, 3]);
  });

  it("iki dolu yuvayı takas eder ve yedeği sahaya alınca listeden çıkarır", () => {
    const tactic = autoLineup(createTactic(clubId), players);
    const [first, second, third] = tactic.startingEleven;
    expect(assignStarter(tactic, 0, second, players)).toBe(tactic);
    expect(assignStarter(tactic, 1, first, players)).toBe(tactic);
    expect(assignStarter(tactic, 1, third, players).startingEleven.slice(1, 3)).toEqual([third, second]);
    const bench = toggleSubstitute(tactic, players[11].id);
    expect(assignStarter(bench, 0, players[11].id, players).substitutes).toEqual([]);
    expect(assignStarter(tactic, 0, "", players).startingEleven[0]).toBe("");
  });

  it("30 bölgeyi ve sadece dolu yerlerin kapsamasını gösterir", () => {
    const draft = createTactic(clubId);
    const withKeeper = assignStarter(draft, 0, players[0].id, players);
    expect(pitchCoverage(draft)).toHaveLength(30);
    expect(pitchCoverage(draft).every(({ coverage }) => coverage === 0)).toBe(true);
    const zones = pitchCoverage(withKeeper);
    expect(zones.find(({ zone }) => zone.band === 0 && zone.lane === 2)?.coverage).toBe(1);
    expect(zones.find(({ zone }) => zone.band === 1 && zone.lane === 1)?.coverage).toBe(0.5);
    expect(zones.find(({ zone }) => zone.band === 2 && zone.lane === 0)?.coverage).toBe(0.2);
    expect(zones.find(({ zone }) => zone.band === 3 && zone.lane === 2)?.coverage).toBe(0);
  });

  it("en fazla yedi yedek alır ve bir oyuncuyu iki kez seçtirmez", () => {
    const tactic = autoLineup(createTactic(clubId), players);
    const withBench = players.reduce((draft, player) => toggleSubstitute(draft, player.id), tactic);
    expect(withBench.substitutes).toEqual(players.slice(11, 18).map((p) => p.id));
    expect(toggleSubstitute(withBench, players[11].id).substitutes).toHaveLength(6);
  });

  it("otomatik dizilimde uygun mevkileri korur, kondisyonu gözetir ve oynayamayacakları atlar", () => {
    const squad: Player[] = players.map((p, i) => ({
      ...p, condition: i === 0 ? 50 : 100,
      suspensionMatches: i === 1 ? 1 : 0,
      injury: i === 2 ? { matchesRemaining: 1 } : null,
    }));
    const draft = toggleSubstitute(createTactic(clubId), squad[11].id);
    const tactic = autoLineup(draft, squad);
    expect(tactic.startingEleven[0]).toBe(squad[11].id);
    expect(tactic.startingEleven).not.toContain(squad[1].id);
    expect(tactic.startingEleven).not.toContain(squad[2].id);
    expect(tactic.substitutes).toEqual([]);
    expect(tactic.startingEleven).not.toContain(squad[0].id);
    expect(new Set(tactic.startingEleven).size).toBe(11);
    expect(validateTactic(tactic, clubId, squad)).toBe(true);
    const changed = changeFormation(tactic, "4-3-3", squad);
    expect(new Set(changed.startingEleven)).toEqual(new Set(tactic.startingEleven));
    expect(autoLineup(draft, []).startingEleven).toEqual(Array(11).fill(""));
  });

  it("eksik kadroyu saklar, bozuk kayıtları reddeder", () => {
    const draft = createTactic(clubId);
    const tactic = autoLineup(draft, players);
    expect(validateTactic(draft, clubId, players)).toBe(true);
    expect(validateTactic(tactic, clubId, players)).toBe(true);
    expect(validateTactic(tactic, "other-club", players)).toBe(false);
    expect(validateTactic({ ...tactic, formation: "1-9" }, clubId, players)).toBe(false);
    expect(validateTactic({ ...tactic, startingEleven: [] }, clubId, players)).toBe(false);
    expect(validateTactic({ ...tactic, substitutes: [players[0].id] }, clubId, players)).toBe(false);
    expect(validateTactic({ ...tactic, substitutes: ["missing"] }, clubId, players)).toBe(false);
    expect(validateTactic({ ...tactic, substitutes: players.slice(11, 19).map((p) => p.id) }, clubId, players)).toBe(false);
    expect(validateTactic({ ...tactic, instructions: { ...tactic.instructions, pressing: "toString" } }, clubId, players)).toBe(false);
  });
});

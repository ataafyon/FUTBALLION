import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CREST } from "../../crest/lib/options";
import type { SavedClub } from "../../team-builder/lib/storage";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import { autoLineup, createTactic, getSlots } from "./lineup";
import { loadTactic, saveTactic } from "./storage";

afterEach(() => vi.unstubAllGlobals());

const clubId = "test-club";
const players = draftToPlayers(
  getSlots("4-4-2").concat(getSlots("4-4-2")).map(({ role }, index) => ({
    key: String(index), firstName: "Oyuncu", lastName: String(index + 1),
    role, age: 23, shirtNumber: index + 1,
    appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
  })), clubId,
);
const club: SavedClub = {
  id: clubId, name: "Deneme Spor", shortName: "DS", crest: DEFAULT_CREST,
  kits: { home: { primary: "#0b3d2e", secondary: "#a6ff4d" } },
  players, createdAt: "2026-12-01T00:00:00.000Z",
};
const tactic = autoLineup(createTactic(clubId), players);

function stubStorage(entries: Record<string, string> = {}) {
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => entries[key] ?? null,
      setItem: (key: string, value: string) => { entries[key] = value; },
    },
  });
  return entries;
}

describe("taktik kaydı", () => {
  it("kaydedilen taktiği aynen geri yükler", () => {
    const entries = stubStorage();
    expect(saveTactic(club, tactic)).toBe(true);
    expect(Object.keys(entries)).toEqual([`futballion.tactic.v1.${clubId}.${club.createdAt}`]);
    expect(loadTactic(club)).toEqual(tactic);
  });

  it("aynı kimlikle yeniden kurulan kulübe eski taktiği yüklemez", () => {
    stubStorage();
    saveTactic(club, tactic);
    expect(loadTactic({ ...club, createdAt: "2026-12-02T00:00:00.000Z" })).toBeNull();
  });

  it("geçersiz taktiği kaydetmez", () => {
    const entries = stubStorage();
    expect(saveTactic(club, { ...tactic, clubId: "baska-kulup" })).toBe(false);
    expect(saveTactic(club, { ...tactic, startingEleven: tactic.startingEleven.slice(1) })).toBe(false);
    expect(entries).toEqual({});
  });

  it("bozuk veya kadroya uymayan kaydı yok sayar", () => {
    const key = `futballion.tactic.v1.${clubId}.${club.createdAt}`;
    stubStorage({ [key]: "{bozuk" });
    expect(loadTactic(club)).toBeNull();

    const stranger = [...tactic.startingEleven];
    stranger[0] = "kadroda-olmayan";
    stubStorage({ [key]: JSON.stringify({ ...tactic, startingEleven: stranger }) });
    expect(loadTactic(club)).toBeNull();
  });

  it("depolama kapalıyken hata fırlatmaz", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => { throw new Error("kapalı"); },
        setItem: () => { throw new Error("kapalı"); },
      },
    });
    expect(saveTactic(club, tactic)).toBe(false);
    expect(loadTactic(club)).toBeNull();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { loadClub, loadDraft, saveClubFromDraft, saveDraft } from "./storage";
import type { ClubDraft } from "./types";

afterEach(() => vi.unstubAllGlobals());

const draft: ClubDraft = {
  name: "  Deneme Spor  ",
  shortName: "DS",
  crest: DEFAULT_CREST,
  primaryColor: "#0b3d2e",
  secondaryColor: "#a6ff4d",
  players: [
    { key: "a", firstName: "Ali", lastName: "Kaya", role: "GK", age: 24, shirtNumber: 1,
      appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 } },
    { key: "b", firstName: "Can", lastName: "Er", role: "ST", age: 21, shirtNumber: 9,
      appearance: { skinTone: 1, hairStyle: 1, hairColor: 1, face: 1 } },
  ],
};

function stubStorage(entries: Record<string, string> = {}) {
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => entries[key] ?? null,
      setItem: (key: string, value: string) => { entries[key] = value; },
    },
  });
  return entries;
}

describe("takım kurucu kaydı", () => {
  it("taslağı kaydeder ve aynen geri yükler", () => {
    const entries = stubStorage();
    saveDraft(draft);
    expect(Object.keys(entries)).toEqual(["futballion.clubDraft.v2"]);
    expect(loadDraft()).toEqual(draft);
  });

  it("taslaktan kulüp kurar: ad kırpılır, renkler formaya, oyuncular kulübe geçer", () => {
    const entries = stubStorage();
    const club = saveClubFromDraft(draft);
    expect(club).toMatchObject({
      id: "local-club", name: "Deneme Spor", shortName: "DS", crest: DEFAULT_CREST,
      kits: { home: { primary: "#0b3d2e", secondary: "#a6ff4d" } },
    });
    expect(club.players).toHaveLength(2);
    expect(club.players.every((player) => player.clubId === "local-club")).toBe(true);
    expect(Number.isNaN(Date.parse(club.createdAt))).toBe(false);
    expect(Object.keys(entries)).toEqual(["futballion.club.v1"]);
    expect(loadClub()).toEqual(club);
  });

  it("depolama kapalıyken hata fırlatmaz", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => { throw new Error("kapalı"); },
        setItem: () => { throw new Error("kapalı"); },
      },
    });
    expect(() => saveDraft(draft)).not.toThrow();
    expect(saveClubFromDraft(draft).name).toBe("Deneme Spor");
    expect(loadDraft()).toBeNull();
    expect(loadClub()).toBeNull();
  });
});

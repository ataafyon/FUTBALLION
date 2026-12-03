import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CREST } from "../../crest/lib/options";
import type { ClubAppearance, LocalClub } from "./club";
import { saveAppearance } from "./storage";

afterEach(() => vi.unstubAllGlobals());

const CLUB_KEY = "futballion.club.v1";
const club: LocalClub = {
  id: "local-club", name: "Deneme Spor", shortName: "DS", crest: DEFAULT_CREST,
  kits: { home: { primary: "#0b3d2e", secondary: "#a6ff4d" } },
  players: [], createdAt: "2026-12-01T00:00:00.000Z",
};
const appearance: ClubAppearance = {
  crest: { ...DEFAULT_CREST, shape: "round", text: "XX" },
  kits: { home: { primary: "#1f7a4e", secondary: "#c9d1d9" }, away: { primary: "#c9d1d9", secondary: "#0e0f14" } },
};

function stubStorage(entries: Record<string, string>) {
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => entries[key] ?? null,
      setItem: (key: string, value: string) => { entries[key] = value; },
    },
  });
  return entries;
}

describe("saveAppearance", () => {
  it("armayı ve formaları kaydeder; tasarlanmış armada kısa adı korur", () => {
    const entries = stubStorage({ [CLUB_KEY]: JSON.stringify(club) });
    const saved = saveAppearance(club, appearance);
    expect(saved).toMatchObject({ crest: { shape: "round", text: "DS" }, kits: appearance.kits });
    expect(JSON.parse(entries[CLUB_KEY]!)).toEqual(saved);
  });

  it("yüklenmiş armayı olduğu gibi kaydeder", () => {
    stubStorage({ [CLUB_KEY]: JSON.stringify(club) });
    const crest = { type: "uploaded" as const, url: "https://example.com/arma.png" };
    expect(saveAppearance(club, { ...appearance, crest })?.crest).toEqual(crest);
  });

  it("kayıtlı kulüp yoksa veya başka kulüpse hiçbir şey yazmaz", () => {
    const empty = stubStorage({});
    expect(saveAppearance(club, appearance)).toBeNull();
    expect(empty).toEqual({});

    const other = JSON.stringify({ ...club, createdAt: "2026-12-02T00:00:00.000Z" });
    const entries = stubStorage({ [CLUB_KEY]: other });
    expect(saveAppearance(club, appearance)).toBeNull();
    expect(entries[CLUB_KEY]).toBe(other);
  });

  it("depolama yazmaya kapalıysa null döner", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => JSON.stringify(club),
        setItem: () => { throw new Error("dolu"); },
      },
    });
    expect(saveAppearance(club, appearance)).toBeNull();
  });
});

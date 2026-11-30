import { DEMO_SCRIPT, type ScriptAction } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import type { LineupPlayer } from "../../live-match-data/lineups";
import { lineupList } from "./lineup-list";

const starters: LineupPlayer[] = Array.from({ length: 11 }, (_, index) => ({
  id: `h${index}`, side: "home", number: index + 1, name: `Oyuncu${index}`, role: index ? "DF" : "GK",
  slotRole: index ? "LB" : "GK", home: { x: 10, y: 34 },
}));
// Değişiklikte giren yedek, çıkan oyuncunun bilgilerini (slotRole dahil) devralır.
const incoming: LineupPlayer = { ...starters[1]!, id: "h12", number: 12, name: "Yedek" };
const away: LineupPlayer = { ...starters[0]!, id: "a0", side: "away" };
const substitution: ScriptAction = {
  ...DEMO_SCRIPT.actions[0]!, id: "s1", kind: "substitution", minute: 60, side: "home", actor: "h1", target: "h12",
};

describe("dizilişler listesi", () => {
  it("ilk 11'i 11 kişi tutar, oyuna gireni dakikasıyla ayrı verir", () => {
    const script = { players: [...starters, incoming, away], actions: [...DEMO_SCRIPT.actions, substitution] };
    const { starters: eleven, substitutes } = lineupList(script, "home");
    expect(eleven.map(({ id }) => id)).toEqual(starters.map(({ id }) => id));
    expect(substitutes).toEqual([{ player: incoming, minute: 60 }]);
    expect(lineupList(script, "away")).toEqual({ starters: [away], substitutes: [] });
  });

  it("değişiklik yoksa herkes ilk 11'dedir", () => {
    const { starters: eleven, substitutes } = lineupList({ players: starters, actions: [] }, "home");
    expect(eleven).toHaveLength(11);
    expect(substitutes).toEqual([]);
  });
});

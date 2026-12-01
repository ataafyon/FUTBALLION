import { simulateMatch } from "@futballion/engine";
import { DEMO_SCRIPT, matchTimeAt, type MatchScript } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import { matchTimeLabel } from "./clock";

const SEEDS = [1, 7, 42, 99, 123, 2026, 31337, 987654];

function scriptFor(seed: number): MatchScript {
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
    id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
  })));
  return prepareMatchScript(`m${seed}`, seed, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, players).script;
}

const totalSeconds = ({ minute, second }: { minute: number; second: number }) =>
  minute < 1 ? 0 : (minute - 1) * 60 + second;

describe("maç saati (geçen süre)", () => {
  it("oynatmanın başında 00:00 gösterir", () => {
    for (const seed of SEEDS) {
      expect(matchTimeLabel(matchTimeAt(scriptFor(seed), 0))).toBe("00:00");
    }
    expect(matchTimeLabel({ minute: 0, second: 0 })).toBe("00:00");
  });

  it("geçen süre biçimini ve 90+ uzatmayı kullanır", () => {
    expect(matchTimeLabel({ minute: 1, second: 59 })).toBe("00:59");
    expect(matchTimeLabel({ minute: 46, second: 0 })).toBe("45:00");
    expect(matchTimeLabel({ minute: 90, second: 30 })).toBe("89:30");
    expect(matchTimeLabel({ minute: 92, second: 10 })).toBe("90+2");
  });

  it("sakin bir dakikada saniyeler 2 sn içinde akar (en az 15 farklı değer, artan)", () => {
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      const calm = [...new Set(script.actions.map(({ minute }) => minute))].find((minute) =>
        minute > 1 && minute < 90 && script.actions.every((a) => a.minute !== minute || !a.highlight));
      expect(calm, `seed ${seed}: sakin dakika yok`).toBeDefined();
      const start = script.actions.find((a) => a.minute === calm)!.t;
      const end = script.actions.find((a) => a.minute > calm!)!.t;
      const seconds: number[] = [];
      for (let ms = start; ms < end; ms += 100) seconds.push(matchTimeAt(script, ms).second);
      expect(new Set(seconds).size, `seed ${seed}`).toBeGreaterThanOrEqual(15);
      expect(seconds).toEqual([...seconds].sort((a, b) => a - b));
    }
  });

  it("tüm maç boyunca saat hiç geri gitmez", () => {
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      let last = 0;
      for (let ms = 0; ms <= script.durationMs; ms += 90) {
        const now = totalSeconds(matchTimeAt(script, ms));
        if (!(now >= last)) throw new Error(`seed ${seed} @${ms}ms: maç saati ${last} → ${now}`);
        last = now;
      }
    }
  });

  it("önemli anlarda saniyeler gerçek hızda akar", () => {
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      const goal = script.actions.find((a) => a.kind === "goal" && a.highlight && a.duration >= 2000);
      if (!goal) continue;
      const speed = script.speed ?? 1;
      const before = matchTimeAt(script, goal.t);
      const after = matchTimeAt(script, goal.t + 1000);
      if (before.second + speed < 59) {
        expect(totalSeconds(after) - totalSeconds(before)).toBeGreaterThanOrEqual(Math.floor(speed) - 1);
        expect(totalSeconds(after) - totalSeconds(before)).toBeLessThanOrEqual(Math.ceil(speed) + 1);
      }
    }
  });
});

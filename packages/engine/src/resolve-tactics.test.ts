import { DEFAULT_TEAM_INSTRUCTIONS } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { resolveTactics, TACTIC_EFFECTS, type SimulationTeam } from "./tactics";

const team = {} as SimulationTeam;

describe("resolveTactics", () => {
  it("talimat verilmezse varsayılan talimatları kullanır", () => {
    const resolved = resolveTactics({ team });
    expect(resolved.instructions).toEqual(DEFAULT_TEAM_INSTRUCTIONS);
    expect(resolved.style).toBe(TACTIC_EFFECTS.style[DEFAULT_TEAM_INSTRUCTIONS.style]);
    expect(resolved.pressingLevel).toBe(DEFAULT_TEAM_INSTRUCTIONS.pressing);
  });

  it("verilen talimatların etkilerini döner", () => {
    const instructions = { style: "attacking", pressing: "high", tempo: "low", defensiveLine: "high", passing: "long" } as const;
    expect(resolveTactics({ team, instructions })).toEqual({
      instructions,
      style: TACTIC_EFFECTS.style.attacking,
      pressing: TACTIC_EFFECTS.pressing.high,
      pressingLevel: "high",
      tempo: TACTIC_EFFECTS.tempo.low,
      defensiveLine: TACTIC_EFFECTS.defensiveLine.high,
      passing: TACTIC_EFFECTS.passing.long,
    });
  });
});

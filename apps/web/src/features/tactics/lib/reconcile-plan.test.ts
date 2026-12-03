import type { Tactic } from "@futballion/shared";
import { DEFAULT_TEAM_INSTRUCTIONS } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { reconcileSubstitutionPlan } from "./lineup";

const tactic: Tactic = {
  clubId: "kulup", formation: "4-4-2",
  startingEleven: ["a", "b", "c"], substitutes: ["x", "y"],
  instructions: DEFAULT_TEAM_INSTRUCTIONS,
};

describe("reconcileSubstitutionPlan", () => {
  it("plan yoksa taktiği olduğu gibi döner", () => {
    expect(reconcileSubstitutionPlan(tactic)).toBe(tactic);
  });

  it("artık sahada olmayan ya da yedekte olmayan oyuncuların kurallarını siler", () => {
    const keep = { outgoingId: "a", incomingId: "x", minute: 60, condition: "minute" } as const;
    const plan = [
      keep,
      { outgoingId: "z", incomingId: "y", minute: 70, condition: "minute" },
      { outgoingId: "b", incomingId: "q", minute: 75, condition: "fitness", threshold: 40 },
    ] satisfies Tactic["substitutionPlan"];
    const result = reconcileSubstitutionPlan({ ...tactic, substitutionPlan: plan });
    expect(result.substitutionPlan).toEqual([keep]);
    expect(result.startingEleven).toBe(tactic.startingEleven);
  });
});

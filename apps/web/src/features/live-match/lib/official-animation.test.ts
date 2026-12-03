import { DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { officialAnimation } from "./staging";

const find = (kind: string) => DEMO_SCRIPT.actions.find((action) => action.kind === kind)!;

describe("officialAnimation", () => {
  it("kart, ofsayt ve düdük anlarında hakem hareketi seçer", () => {
    const card = find("yellow_card");
    expect(officialAnimation(card, card.t + card.duration / 2)?.name).toBe("yellow_card");
    const kickoff = find("kickoff");
    expect(officialAnimation(kickoff, kickoff.t)?.name).toBe("whistle");
    const halfTime = find("half_time");
    expect(officialAnimation(halfTime, halfTime.t)?.name).toBe("whistle");
  });

  it("diğer eylemlerde ve eylem yokken hareket seçmez", () => {
    const pass = find("pass");
    expect(officialAnimation(pass, pass.t)).toBeUndefined();
    expect(officialAnimation(undefined, 0)).toBeUndefined();
  });
});

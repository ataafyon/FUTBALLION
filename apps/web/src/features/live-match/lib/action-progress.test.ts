import type { ScriptAction } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { actionProgress } from "./clock";

const action = (t: number, duration: number) => ({ t, duration }) as ScriptAction;

describe("eylem ilerlemesi", () => {
  it("eylem süresince 0'dan 1'e ilerler ve sınırların dışına taşmaz", () => {
    expect(actionProgress(action(1000, 2000), 500)).toBe(0);
    expect(actionProgress(action(1000, 2000), 1000)).toBe(0);
    expect(actionProgress(action(1000, 2000), 2000)).toBe(0.5);
    expect(actionProgress(action(1000, 2000), 3000)).toBe(1);
    expect(actionProgress(action(1000, 2000), 9000)).toBe(1);
  });

  it("süresi 0 olan eylemde NaN vermez: başlamadan 0, başladıktan sonra 1", () => {
    expect(actionProgress(action(1000, 0), 999)).toBe(0);
    expect(actionProgress(action(1000, 0), 1000)).toBe(1);
    expect(actionProgress(action(1000, 0), 1500)).toBe(1);
  });
});

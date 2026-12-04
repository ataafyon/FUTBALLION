import { describe, expect, it } from "vitest";
import { isPhone, lockLandscape, unlockOrientation } from "./orientation";

describe("lockLandscape", () => {
  it("destekleniyorsa yataya kilitler", async () => {
    const calls: string[] = [];
    expect(await lockLandscape({ lock: async (o) => { calls.push(o); } })).toBe(true);
    expect(calls).toEqual(["landscape"]);
  });

  it("desteklenmezse ya da reddedilirse hata vermez", async () => {
    expect(await lockLandscape(undefined)).toBe(false);
    expect(await lockLandscape({})).toBe(false);
    expect(await lockLandscape({ lock: () => Promise.reject(new Error("NotSupportedError")) })).toBe(false);
    expect(() => unlockOrientation({ unlock: () => { throw new Error("x"); } })).not.toThrow();
  });

  it("yalnızca telefonda denenir", () => {
    expect(isPhone(5, 390)).toBe(true);
    expect(isPhone(0, 390)).toBe(false);
    expect(isPhone(10, 820)).toBe(false);
  });
});

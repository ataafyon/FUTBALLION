import { afterEach, describe, expect, it, vi } from "vitest";
import { createDemo } from "./demo";
import { loadDemo, saveDemo } from "./storage";

afterEach(() => vi.unstubAllGlobals());

function stubStorage(entries: Record<string, string> = {}) {
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => entries[key] ?? null,
      setItem: (key: string, value: string) => { entries[key] = value; },
    },
  });
  return entries;
}

describe("tesis demosu tarayıcı kaydı", () => {
  it("demoyu kaydeder ve aynen geri yükler", () => {
    const entries = stubStorage();
    const demo = createDemo();
    saveDemo(demo);
    expect(Object.keys(entries)).toEqual(["futballion.facilities.v1"]);
    expect(loadDemo()).toEqual(demo);
  });

  it("kayıt yoksa veya bozuksa boş döner", () => {
    stubStorage();
    expect(loadDemo()).toBeUndefined();
    stubStorage({ "futballion.facilities.v1": "{bozuk" });
    expect(loadDemo()).toBeUndefined();
  });

  it("depolama kapalıyken çökmez", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => { throw new Error("kapalı"); },
        setItem: () => { throw new Error("kapalı"); },
      },
    });
    expect(() => saveDemo(createDemo())).not.toThrow();
    expect(loadDemo()).toBeUndefined();
  });
});

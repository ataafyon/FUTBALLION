import { afterEach, describe, expect, it, vi } from "vitest";
import { AVATAR_KEY, loadAvatarStore, saveAvatarStore } from "./extras";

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

const photo = "data:image/png;base64,AAAA";

describe("avatar tarayıcı kaydı", () => {
  it("ayakkabı ve fotoğrafı kaydeder ve aynen geri yükler", () => {
    const entries = stubStorage();
    const store = { a: { shoe: 2, photo }, b: { shoe: 0 } };
    expect(saveAvatarStore(store)).toBe(true);
    expect(Object.keys(entries)).toEqual([AVATAR_KEY]);
    expect(loadAvatarStore()).toEqual(store);
  });

  it("kayıt yoksa boş, bozuk girdileri atlayarak yükler", () => {
    stubStorage();
    expect(loadAvatarStore()).toEqual({});
    stubStorage({ [AVATAR_KEY]: JSON.stringify({ a: { shoe: 1 }, b: { shoe: 99 }, c: { shoe: 1, photo: "kötü" } }) });
    expect(loadAvatarStore()).toEqual({ a: { shoe: 1 }, c: { shoe: 1 } });
  });

  it("depolama kapalı veya doluyken çökmez", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => { throw new Error("kapalı"); },
        setItem: () => { throw new Error("dolu"); },
      },
    });
    expect(loadAvatarStore()).toEqual({});
    expect(saveAvatarStore({ a: { shoe: 1 } })).toBe(false);
  });
});

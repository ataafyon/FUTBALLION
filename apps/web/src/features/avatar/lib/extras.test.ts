import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXTRAS,
  isValidPhoto,
  parseStore,
  PHOTO_MAX_CHARS,
  pruneStore,
  resolveExtras,
  validatePhotoFile,
  withPhoto,
  withShoe,
} from "./extras";

const PHOTO = "data:image/jpeg;base64,QUJDRA==";

describe("withShoe / withPhoto", () => {
  it("ayakkabı ve foto ayrı ayrı güncellenir, diğeri korunur", () => {
    let store = withShoe({}, "k1", 3);
    store = withPhoto(store, "k1", PHOTO);
    expect(store.k1).toEqual({ shoe: 3, photo: PHOTO });
    store = withShoe(store, "k1", 5);
    expect(store.k1).toEqual({ shoe: 5, photo: PHOTO });
    store = withPhoto(store, "k1", null);
    expect(store.k1).toEqual({ shoe: 5 });
  });

  it("geçersiz ayakkabı ve foto kaydı değiştirmez", () => {
    const store = { k1: { shoe: 1 } };
    expect(withShoe(store, "k1", 9)).toBe(store);
    expect(withShoe(store, "k1", 1.5)).toBe(store);
    expect(withPhoto(store, "k1", "javascript:alert(1)")).toBe(store);
    expect(withPhoto(store, "k1", "data:image/svg+xml;base64,AAAA")).toBe(store);
  });

  it("girdiyi değiştirmez", () => {
    const store = { k1: { shoe: 1 } };
    withShoe(store, "k1", 2);
    expect(store.k1.shoe).toBe(1);
  });
});

describe("isValidPhoto", () => {
  it("sadece küçük png/jpeg/webp veri adresleri", () => {
    expect(isValidPhoto(PHOTO)).toBe(true);
    expect(isValidPhoto("data:image/png;base64,AAAA")).toBe(true);
    expect(isValidPhoto("https://ornek.com/foto.jpg")).toBe(false);
    expect(isValidPhoto(`data:image/jpeg;base64,${"A".repeat(PHOTO_MAX_CHARS)}`)).toBe(false);
  });
});

describe("parseStore", () => {
  it("geçerli kaydı okur, bozuk girdileri atlar", () => {
    const raw = JSON.stringify({ a: { shoe: 2, photo: PHOTO }, b: { shoe: 99 }, c: { shoe: 1, photo: "bozuk" }, d: null });
    expect(parseStore(raw)).toEqual({ a: { shoe: 2, photo: PHOTO }, c: { shoe: 1 } });
  });

  it("boş veya bozuk JSON'da boş kayıt", () => {
    expect(parseStore(null)).toEqual({});
    expect(parseStore("bozuk{")).toEqual({});
    expect(parseStore("[1,2]")).toEqual({});
  });
});

describe("resolveExtras", () => {
  const store = { "taslak-a": { shoe: 2 }, "taslak-b": { shoe: 4, photo: PHOTO }, "local-club-p3": { shoe: 5 } };
  const draftKeys = ["taslak-a", "taslak-b", "taslak-c"];

  it("önce oyuncu id'sine bakar", () => {
    expect(resolveExtras(store, "local-club-p3", draftKeys)).toEqual({ shoe: 5 });
  });

  it("yoksa sıra numarasıyla taslaktaki anahtarı bulur", () => {
    expect(resolveExtras(store, "local-club-p1", draftKeys)).toEqual({ shoe: 2 });
    expect(resolveExtras(store, "local-club-p2", draftKeys)).toEqual({ shoe: 4, photo: PHOTO });
  });

  it("bulunamazsa varsayılan", () => {
    expect(resolveExtras(store, "local-club-p9", draftKeys)).toEqual(DEFAULT_EXTRAS);
    expect(resolveExtras(store, "bot-oyuncu", draftKeys)).toEqual(DEFAULT_EXTRAS);
    expect(resolveExtras(store, "local-club-p1")).toEqual(DEFAULT_EXTRAS);
  });
});

describe("pruneStore", () => {
  it("silinen oyuncuların kaydını temizler", () => {
    expect(pruneStore({ a: { shoe: 1 }, b: { shoe: 2 } }, ["b"])).toEqual({ b: { shoe: 2 } });
  });
});

describe("validatePhotoFile", () => {
  it("tür ve boyut kontrolü", () => {
    expect(validatePhotoFile({ type: "image/jpeg", size: 2_000_000 })).toBeNull();
    expect(validatePhotoFile({ type: "image/gif", size: 10 })).toMatch(/PNG, JPG/);
    expect(validatePhotoFile({ type: "image/png", size: 9 * 1024 * 1024 })).toMatch(/8 MB/);
  });
});

import { describe, expect, it } from "vitest";
import { parseStore } from "./extras";

describe("parseStore güvenliği", () => {
  it("__proto__ anahtarını atlar, kaydın yapısını bozmaz", () => {
    const store = parseStore('{"__proto__":{"shoe":1},"oyuncu":{"shoe":2}}');
    expect(Object.getPrototypeOf(store)).toBe(Object.prototype);
    expect(Object.keys(store)).toEqual(["oyuncu"]);
    expect(store).toEqual({ oyuncu: { shoe: 2 } });
  });
});

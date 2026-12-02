import { createRng } from "@futballion/match-script";
import { expect, it } from "vitest";

// Spiker paketinin eski kendi kopyası (mulberry32): ortak üreteç aynı sayıları vermeli ki aynı maç aynı metni üretsin.
function previousRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  };
}

it("ortak rastgele sayı üreteci spikerin eski kopyasıyla aynı diziyi verir", () => {
  for (const seed of [0, 1, 42, 158, 2 ** 31, -7, 4_294_967_295]) {
    const shared = createRng(seed);
    const previous = previousRng(seed);
    for (let i = 0; i < 200; i++) expect(shared()).toBe(previous());
  }
});

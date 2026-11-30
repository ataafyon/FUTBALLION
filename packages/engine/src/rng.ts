/**
 * Tohumlu (seed) rastgele sayı üreteci — mulberry32.
 * Aynı seed her zaman aynı sonucu verir. Online oyunda bu önemli:
 * bir maç tekrar hesaplanırsa sonuç değişmemeli.
 */
export function createRng(seed: number): () => number {
  return resumeRng({ cursor: seed >>> 0 });
}

export function resumeRng(state: { cursor: number }): () => number {
  return () => {
    const a = state.cursor = (state.cursor + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

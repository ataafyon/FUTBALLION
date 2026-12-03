import { describe, expect, it } from "vitest";
import { buildBracket, CUP_ROUNDS } from "./bracket";

const match = (id: string, round: number, kickoffAt = `2026-12-0${round}T07:00:00Z`) => ({ id, round, kickoffAt });

describe("kupa ağacı", () => {
  it("dört tur kurar; turlarda 8, 4, 2 ve 1 maç yeri olur", () => {
    const rounds = buildBracket([], new Map(), [null, null, null, null]);
    expect(rounds.map(({ name }) => name)).toEqual([...CUP_ROUNDS]);
    expect(rounds.map(({ matches }) => matches.length)).toEqual([8, 4, 2, 1]);
    expect(rounds.every(({ kickoffAt, matches }) => kickoffAt === null && matches.every((m) => m === null))).toBe(true);
  });

  it("maçları kendi turuna ve yuvasına yerleştirir", () => {
    const first = match("a", 1);
    const second = match("b", 1);
    const semi = match("c", 3);
    const rounds = buildBracket([first, second, semi], new Map([["a", 6], ["b", 0], ["c", 1]]), []);
    expect(rounds[0].matches[0]).toBe(second);
    expect(rounds[0].matches[6]).toBe(first);
    expect(rounds[0].matches.filter(Boolean)).toHaveLength(2);
    expect(rounds[2].matches).toEqual([null, semi]);
    expect(rounds[1].matches.every((m) => m === null)).toBe(true);
  });

  it("yuvası bilinmeyen veya yuvası tur dışında kalan maçı göstermez", () => {
    const rounds = buildBracket([match("a", 4), match("b", 2)], new Map([["b", 9]]), []);
    expect(rounds[3].matches).toEqual([null]);
    expect(rounds[1].matches.every((m) => m === null)).toBe(true);
  });

  it("tur saatini önce maçtan, yoksa takvimden alır", () => {
    const rounds = buildBracket([match("a", 2, "2026-12-05T07:00:00Z")], new Map([["a", 0]]),
      ["2026-12-01T00:00:00Z", "2026-12-02T00:00:00Z", "2026-12-03T00:00:00Z", null]);
    expect(rounds.map(({ kickoffAt }) => kickoffAt))
      .toEqual(["2026-12-01T00:00:00Z", "2026-12-05T07:00:00Z", "2026-12-03T00:00:00Z", null]);
  });
});

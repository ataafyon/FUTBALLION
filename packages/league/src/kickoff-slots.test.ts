import { MAX_CONCURRENT_LEAGUE_MATCHES } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { selectKickoffSlots } from "./kickoff-slots";

// Dakikalar gece yarısından itibaren: 600 = 10.00, 900 = 15.00.
const range = (start: number, end: number) =>
  Array.from({ length: (end - start) / 15 + 1 }, (_, index) => start + index * 15);

describe("selectKickoffSlots", () => {
  it("16 kulüplük ligde ana pencereleri (10.00–12.00 ve 15.00–17.00) kullanır", () => {
    const { periods, capacity } = selectKickoffSlots(8);
    expect(capacity).toBe(MAX_CONCURRENT_LEAGUE_MATCHES);
    expect(periods[0]).toEqual(range(600, 705));
    expect(periods[1]).toEqual(range(900, 1005));
  });

  it("ana pencereye sığmayınca ilk yedek pencereye (09.00–13.00 ve 14.00–18.00) geçer", () => {
    const { periods, capacity } = selectKickoffSlots(40);
    expect(capacity).toBe(MAX_CONCURRENT_LEAGUE_MATCHES);
    expect(periods[0]).toEqual(range(540, 765));
    expect(periods[1]).toEqual(range(840, 1065));
  });

  it("tek parça yedek pencerede günü 15.00'ten böler ve 12 saati aşmaz", () => {
    const { periods, capacity } = selectKickoffSlots(80);
    expect(capacity).toBe(MAX_CONCURRENT_LEAGUE_MATCHES);
    expect(periods[0]).toEqual(range(540, 885));
    expect(periods[1]).toEqual(range(900, 1260));
  });

  it("hiçbir pencere yetmezse aynı anda oynanan maç sınırını bir artırır", () => {
    const { periods, capacity } = selectKickoffSlots(100);
    expect(capacity).toBe(MAX_CONCURRENT_LEAGUE_MATCHES + 1);
    expect(periods[0]![0]).toBe(540);
  });

  it("artırılmış sınırla da sığmıyorsa Türkçe hata verir", () => {
    expect(() => selectKickoffSlots(145)).toThrow("dinlenme süresini koruyan saatlere sığmıyor");
  });
});

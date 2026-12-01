import { describe, expect, it } from "vitest";
import { stadiumConfigFor, stadiumVariants, type StadiumVariant } from "./config";
import { standSeats } from "./stands/layout";
import { standSurfaces } from "./stands/surfaces";
import { generateGrass } from "./pitch/grass";

const home = { name: "Işıkspor", shortName: "IŞK", primaryColor: "#d43141", secondaryColor: "#204050" };

describe("stadyum yapılandırması", () => {
  it("aynı maç ve kulüp için aynı yapılandırmayı üretir", () => {
    const match = { matchId: "lig-7", kickoffAt: Date.UTC(2026, 11, 1, 16) };
    const config = stadiumConfigFor(match, home);
    expect(config).toEqual(stadiumConfigFor({ ...match }, { ...home }));
    expect(config.name).toBe("Işıkspor Stadyumu");
    expect(config.seatColors).toEqual([home.primaryColor, home.secondaryColor]);
    expect(config.ads[0]).toMatchObject({ text: "FUTBALLION" });
    expect(config.ads[0]?.accent).toBeUndefined();
    expect(config.ads[1]?.accent).toBe(home.secondaryColor);
    expect(config.crest.shortName).toBe(home.shortName);
  });

  it("dört varyasyonun geometrisini aynı tribün ve çim üreticilerine verir", () => {
    const variants = Object.keys(stadiumVariants) as StadiumVariant[];
    const stats = variants.map((venue) => {
      const config = stadiumConfigFor({ matchId: "örnek", venue }, home);
      const { concrete, banner } = standSurfaces("#111111", "#ffffff", "#abff00", config.structure.rows);
      const seats = standSeats(false, config.structure.rows);
      const result = { seats: seats.length, vertices: concrete.getAttribute("position").count };
      concrete.dispose();
      banner.dispose();
      return result;
    });
    expect(stats[1].seats).toBeGreaterThan(stats[0].seats);
    expect(stats[2].vertices).toBeLessThan(stats[0].vertices);
    expect(stats[3]).toEqual(stats[0]);
    const final = stadiumConfigFor({ matchId: "örnek", venue: "final" }, home);
    const turf = generateGrass(64, final.pattern).color;
    const league = generateGrass(64, stadiumVariants.league.pattern).color;
    expect(turf.slice(0, 64 * 4)).toEqual(league.slice(0, 64 * 4));
    expect(turf).not.toEqual(league);
  });
});

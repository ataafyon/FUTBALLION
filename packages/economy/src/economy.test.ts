import { readFileSync } from "node:fs";
import { completeUpgrades, upgradeCost } from "@futballion/facilities";
import { ROUNDS_PER_SEASON, type Club } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { applyMatchday, ECONOMY_BALANCE, matchdayIncome, seasonEndPrize, weeklyWages } from "./index";

const levelOne = { level: 1, upgradeCompletesAt: null };
const startingClub = {
  budget: ECONOMY_BALANCE.startingBudget,
  facilities: {
    stadium: levelOne,
    trainingGround: levelOne,
    physioClinic: levelOne,
    fitnessCenter: levelOne,
    fanShop: levelOne,
    youthAcademy: levelOne,
  },
} satisfies Pick<Club, "budget" | "facilities">;

const averageSquad = [
  ...Array.from({ length: 8 }, () => ({ age: 20, salary: 0 })),
  ...Array.from({ length: 12 }, () => ({ age: 26, salary: 0 })),
  ...Array.from({ length: 5 }, () => ({ age: 32, salary: 0 })),
];

describe("Kulüp finansı", () => {
  it.each([
    [1, 58_000, 34_000],
    [2, 49_500, 28_500],
    [3, 41_000, 23_000],
  ] as const)("%i. Lig iç saha ve deplasman gelirini hesaplar", (tier, home, away) => {
    expect(matchdayIncome(startingClub, true, tier, 1)).toBe(home);
    expect(matchdayIncome(startingClub, false, tier, 1)).toBe(away);
  });

  it("Yaş sınırlarında varsayılan maaşı ve pozitif sözleşme tutarını kullanır", () => {
    const ages = [17, 21, 22, 29, 30, 35];
    expect(ages.map((age) => weeklyWages([{ age, salary: 0 }]))).toEqual([400, 400, 650, 650, 550, 550]);
    expect(weeklyWages([{ age: 20, salary: 900 }, { age: 25, salary: 0 }])).toBe(1_550);
    expect(weeklyWages([])).toBe(0);
  });

  it("eksi veya geçersiz maaşı reddeder (maaş gelire dönüşmez)", () => {
    for (const salary of [-5_000, -0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => weeklyWages([{ age: 20, salary }])).toThrow(RangeError);
    }
    expect(weeklyWages([{ age: 20, salary: 1 }])).toBe(1);
  });

  it("Sezon ödülünü kademeye ve sıraya göre verir", () => {
    expect(seasonEndPrize(1, 1)).toBe(300_000);
    expect(seasonEndPrize(2, 16)).toBe(90_000);
    expect(seasonEndPrize(3, 8)).toBe(108_000);
    for (const position of [0, 17, 1.5, NaN]) {
      expect(() => seasonEndPrize(3, position)).toThrow(RangeError);
    }
  });

  it("Maç günü maaşları ve bütün tesislerin bakımını düşer", () => {
    const club = applyMatchday(startingClub, averageSquad, false, 3, 1);
    expect(club.budget).toBe(502_600);
    expect(startingClub.budget).toBe(500_000);
  });

  it("SQL regresyonundaki iki kulübün gelir ve maç sonu bütçesini hesaplar", () => {
    const sql = readFileSync(new URL("../../fairplay/economy-rpc-regression.sql", import.meta.url), "utf8");
    const rows = [...sql.matchAll(/\('(ticket|tv|shop|wages|maintenance)', (-?\d+), (-?\d+)\)/g)];
    expect(rows).toHaveLength(5);
    const home = {
      ...startingClub,
      facilities: completeUpgrades({
        ...startingClub.facilities, stadium: { level: 1, upgradeCompletesAt: "2000-01-01T00:00:00Z" },
      }, new Date("2026-12-02T00:00:00Z")),
    };
    const away = {
      budget: 0,
      facilities: {
        ...startingClub.facilities, stadium: { ...levelOne, level: 10 }, fanShop: { ...levelOne, level: 2 },
      },
    };
    const homeSquad = [{ age: 21, salary: 0 }, { age: 29, salary: 0 }, { age: 30, salary: 0 }, { age: 25, salary: 1234 }];
    const awaySquad = [{ age: 24, salary: 30000 }];
    for (const [club, squad, isHome, column] of [[home, homeSquad, true, 2], [away, awaySquad, false, 3]] as const) {
      const income = rows.filter((row) => row[1] !== "wages" && row[1] !== "maintenance")
        .reduce((total, row) => total + Number(row[column]), 0);
      const delta = rows.reduce((total, row) => total + Number(row[column]), 0);
      expect(matchdayIncome(club, isHome, 3, home.facilities.stadium.level)).toBe(income);
      expect(applyMatchday(club, squad, isHome, 3, home.facilities.stadium.level).budget).toBe(club.budget + delta);
    }
  });

  it("Ortalama 3. Lig kulübü bütün sezon ödeme yapabilir", () => {
    let club = startingClub;
    for (let round = 0; round < ROUNDS_PER_SEASON; round++) {
      club = applyMatchday(club, averageSquad, round % 2 === 1, 3, 1);
      expect(club.budget).toBeGreaterThanOrEqual(0);
    }
    expect(club.budget).toBe(848_000);
    expect(club.budget + seasonEndPrize(3, 8)).toBe(956_000);
  });

  it("Stadyum yatırımı altıncı sezonda maliyetini karşılar", () => {
    let baseline = startingClub;
    let upgraded = {
      budget: startingClub.budget - upgradeCost("stadium", 2),
      facilities: { ...startingClub.facilities, stadium: { ...levelOne, level: 2 } },
    };
    const differences: number[] = [];
    for (let season = 0; season < 6; season++) {
      for (let round = 0; round < ROUNDS_PER_SEASON; round++) {
        const isHome = round % 2 === 1;
        baseline = applyMatchday(baseline, averageSquad, isHome, 3, 1);
        upgraded = applyMatchday(upgraded, averageSquad, isHome, 3, isHome ? 2 : 1);
      }
      differences.push(upgraded.budget - baseline.budget);
    }
    expect(differences).toEqual([-99_000, -78_000, -57_000, -36_000, -15_000, 6_000]);
  });
});

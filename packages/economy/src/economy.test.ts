import { upgradeCost } from "@futballion/facilities";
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
    [1, 70_000, 22_000],
    [2, 60_000, 18_000],
    [3, 50_000, 14_000],
  ] as const)("%i. Lig iç saha ve deplasman gelirini hesaplar", (tier, home, away) => {
    expect(matchdayIncome(startingClub, true, tier)).toBe(home);
    expect(matchdayIncome(startingClub, false, tier)).toBe(away);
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
    const club = applyMatchday(startingClub, averageSquad, false, 3);
    expect(club.budget).toBe(493_600);
    expect(startingClub.budget).toBe(500_000);
  });

  it("Ortalama 3. Lig kulübü bütün sezon ödeme yapabilir", () => {
    let club = startingClub;
    for (let round = 0; round < ROUNDS_PER_SEASON; round++) {
      club = applyMatchday(club, averageSquad, round % 2 === 1, 3);
      expect(club.budget).toBeGreaterThanOrEqual(0);
    }
    expect(club.budget).toBe(848_000);
    expect(club.budget + seasonEndPrize(3, 8)).toBe(956_000);
  });

  it("Stadyum yatırımı üçüncü sezonda maliyetini karşılar", () => {
    let baseline = startingClub;
    let upgraded = {
      budget: startingClub.budget - upgradeCost("stadium", 2),
      facilities: { ...startingClub.facilities, stadium: { ...levelOne, level: 2 } },
    };
    const differences: number[] = [];
    for (let season = 0; season < 3; season++) {
      for (let round = 0; round < ROUNDS_PER_SEASON; round++) {
        const isHome = round % 2 === 1;
        baseline = applyMatchday(baseline, averageSquad, isHome, 3);
        upgraded = applyMatchday(upgraded, averageSquad, isHome, 3);
      }
      differences.push(upgraded.budget - baseline.budget);
    }
    expect(differences).toEqual([-72_000, -24_000, 24_000]);
  });
});

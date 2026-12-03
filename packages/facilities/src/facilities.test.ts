import { describe, expect, it } from "vitest";
import {
  canStartUpgrade,
  completeUpgrades,
  conditionRecoveryBonus,
  facilityEffect,
  fanShopIncome,
  formatTrainingHours,
  youthAttributeValue,
  youthTrainingHours,
  injuryRecoveryMultiplier,
  maintenanceCost,
  stadiumCapacity,
  startUpgrade,
  trainingMultiplier,
  upgradeCost,
  upgradeDurationDays,
  type FacilitiesState,
} from "./index";

const now = new Date("2026-11-28T18:00:00Z");
const justBeforeFinish = new Date("2026-11-29T17:59:59.999Z");
const finish = new Date("2026-11-29T18:00:00Z");
const initial = Object.freeze({
  stadium: Object.freeze({ level: 1, upgradeCompletesAt: null }),
  trainingGround: Object.freeze({ level: 1, upgradeCompletesAt: null }),
  physioClinic: Object.freeze({ level: 1, upgradeCompletesAt: null }),
  fitnessCenter: Object.freeze({ level: 1, upgradeCompletesAt: null }),
  fanShop: Object.freeze({ level: 1, upgradeCompletesAt: null }),
  youthAcademy: Object.freeze({ level: 1, upgradeCompletesAt: null }),
} satisfies FacilitiesState);

describe("tesis maliyeti ve süre", () => {
  it("altı tesiste de seviye arttıkça inşaat ve bakım giderini artırır", () => {
    for (const type of Object.keys(initial) as (keyof FacilitiesState)[]) {
      for (let level = 2; level <= 10; level++) {
        expect(upgradeCost(type, level)).toBeGreaterThan(upgradeCost(type, level - 1));
        expect(maintenanceCost(type, level)).toBeGreaterThan(maintenanceCost(type, level - 1));
      }
    }
  });

  it("yükseltme süresini hedef seviyenin bir eksiği olarak hesaplar", () => {
    expect(upgradeDurationDays(2)).toBe(1);
    expect(upgradeDurationDays(10)).toBe(9);
    expect(() => upgradeDurationDays(11)).toThrow(RangeError);
  });
});

describe("tesis inşaatı", () => {
  it("tam maliyet kadar bütçeyi kabul eder ve yetersiz bütçeyi reddeder", () => {
    const cost = upgradeCost("stadium", 2);
    expect(canStartUpgrade(initial, "stadium", cost, now)).toEqual({ ok: true });
    expect(canStartUpgrade(initial, "stadium", cost - 1, now))
      .toEqual({ ok: false, reason: "Bütçe yetersiz." });
    expect(canStartUpgrade(initial, "stadium", -1, now).ok).toBe(false);
  });

  it("seviye 10 üstüne yükseltmeyi engeller", () => {
    const maxed = { ...initial, stadium: { level: 10, upgradeCompletesAt: null } };
    expect(canStartUpgrade(maxed, "stadium", Number.MAX_SAFE_INTEGER, now).ok).toBe(false);
    expect(() => startUpgrade(maxed, "stadium", now)).toThrow("en yüksek seviyede");
  });

  it("devam eden inşaat varken ikinci inşaatı engeller", () => {
    const building = startUpgrade(initial, "stadium", now);
    expect(canStartUpgrade(building, "trainingGround", upgradeCost("trainingGround", 2), now))
      .toEqual({ ok: false, reason: "Devam eden bir inşaat var." });
    expect(() => startUpgrade(building, "stadium", now)).toThrow("Devam eden bir inşaat var.");
    expect(() => startUpgrade(building, "trainingGround", now)).toThrow("Devam eden bir inşaat var.");
  });

  it("bitiş anında seviyeyi bir kez artırır ve inşaat alanını temizler", () => {
    const building = startUpgrade(initial, "stadium", now);
    expect(building.stadium).toEqual({ level: 1, upgradeCompletesAt: finish.toISOString() });
    expect(completeUpgrades(building, justBeforeFinish)).toBe(building);
    const completed = completeUpgrades(building, finish);
    expect(completed.stadium).toEqual({ level: 2, upgradeCompletesAt: null });
    expect(completeUpgrades(completed, finish)).toBe(completed);
    expect(initial.stadium.upgradeCompletesAt).toBeNull();
    expect(building.stadium.level).toBe(1);
  });

  it("bitiş zamanı bozuk inşaatı bitmiş sayar", () => {
    const broken = { ...initial, stadium: { level: 1, upgradeCompletesAt: "geçersiz" } };
    expect(completeUpgrades(broken, now).stadium).toEqual({ level: 2, upgradeCompletesAt: null });
  });

  it("süresi dolan inşaatı hesaba katarak bir sonraki yükseltmeyi başlatır", () => {
    const building = startUpgrade(initial, "stadium", now);
    expect(canStartUpgrade(building, "stadium", upgradeCost("stadium", 2), finish).ok).toBe(false);
    expect(canStartUpgrade(building, "stadium", upgradeCost("stadium", 3), finish).ok).toBe(true);
    expect(startUpgrade(building, "stadium", finish).stadium).toEqual({
      level: 2,
      upgradeCompletesAt: "2026-12-01T18:00:00.000Z",
    });
  });
});

describe("tesis etkileri", () => {
  it("üst seviyelerde tesis avantajlarını artırır", () => {
    expect(stadiumCapacity(10)).toBeGreaterThan(stadiumCapacity(1));
    expect(trainingMultiplier(10)).toBeGreaterThan(trainingMultiplier(1));
    expect(injuryRecoveryMultiplier(10)).toBeLessThan(injuryRecoveryMultiplier(1));
    expect(injuryRecoveryMultiplier(10)).toBeGreaterThan(0);
    expect(conditionRecoveryBonus(10)).toBeGreaterThan(conditionRecoveryBonus(1));
    expect(fanShopIncome(10)).toBeGreaterThan(fanShopIncome(1));
  });

  it("etkileri Türkçe gösterir", () => {
    expect(facilityEffect("stadium", 8)).toEqual({ label: "Kapasite", value: "12.000 kişi" });
    expect(facilityEffect("trainingGround", 2).value).toBe("1,05 kat");
    expect(facilityEffect("physioClinic", 2).value).toBe("0,96 kat");
    expect(facilityEffect("fitnessCenter", 2).value).toBe("+1 puan / 48 saat");
    expect(facilityEffect("fanShop", 2).value).toBe("4.000 AS");
    expect(facilityEffect("youthAcademy", 1).value).toBe("10 gün, güç 40");
    expect(facilityEffect("youthAcademy", 2).value).toBe("9 gün 5 saat, güç 41");
  });

  it("gençlik akademisi: seviye 1 → 240 saat/40, seviye 10 → 72 saat/50", () => {
    const table = Array.from({ length: 10 }, (_, index) => [youthTrainingHours(index + 1), youthAttributeValue(index + 1)]);
    expect(table).toEqual([
      [240, 40], [221, 41], [203, 42], [184, 43], [165, 44],
      [147, 46], [128, 47], [109, 48], [91, 49], [72, 50],
    ]);
    expect(formatTrainingHours(72)).toBe("3 gün");
    expect(formatTrainingHours(221.5)).toBe("9 gün 6 saat");
    expect(formatTrainingHours(-3)).toBe("0 saat");
    expect(() => youthTrainingHours(11)).toThrow(RangeError);
  });
});

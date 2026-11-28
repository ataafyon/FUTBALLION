import { describe, expect, it } from "vitest";
import { upgradeCost } from "@futballion/facilities";
import { completeDemoUpgrades, constructionProgress, createDemo, startDemoUpgrade } from "./demo";
import { parseDemo } from "./storage";

const now = new Date("2026-11-28T12:00:00Z");

describe("Tesis demosu", () => {
  it("başlangıçta altı tesisi seviye 1 olarak açar", () => {
    const facilities = Object.values(createDemo().facilities);
    expect(facilities).toHaveLength(6);
    expect(facilities.every(({ level, upgradeCompletesAt }) => level === 1 && upgradeCompletesAt === null)).toBe(true);
  });

  it("inşaat başlarken maliyeti bir kez düşer ve ikinci inşaatı engeller", () => {
    const initial = createDemo();
    const current = startDemoUpgrade(initial, "stadium", now);
    expect(current.budget).toBe(initial.budget - upgradeCost("stadium", 2));
    expect(initial.facilities.stadium.upgradeCompletesAt).toBeNull();
    expect(current.facilities.stadium.level).toBe(1);
    expect(startDemoUpgrade(current, "trainingGround", now)).toBe(current);
  });

  it("bütçe yetersizse inşaat başlatmaz", () => {
    const demo = { ...createDemo(), budget: 0 };
    expect(startDemoUpgrade(demo, "stadium", now)).toBe(demo);
  });

  it("geri sayımı gösterir ve süre dolunca seviyeyi yalnızca bir kez artırır", () => {
    const current = startDemoUpgrade(createDemo(), "stadium", now);
    const deadline = current.facilities.stadium.upgradeCompletesAt!;
    expect(constructionProgress(1, deadline, now)).toEqual({ percent: 0, remaining: "1 gün 00:00:00" });
    const halfway = new Date(now.getTime() + (Date.parse(deadline) - now.getTime()) / 2);
    expect(constructionProgress(1, deadline, halfway)).toEqual({ percent: 50, remaining: "12:00:00" });
    expect(completeDemoUpgrades(current, halfway)).toBe(current);
    const finished = completeDemoUpgrades(current, new Date(deadline));
    expect(finished.facilities.stadium).toEqual({ level: 2, upgradeCompletesAt: null });
    expect(finished.budget).toBe(current.budget);
    expect(completeDemoUpgrades(finished, new Date(deadline))).toBe(finished);
    expect(startDemoUpgrade(finished, "trainingGround", new Date(deadline)).facilities.trainingGround.upgradeCompletesAt)
      .not.toBeNull();
  });

  it("kaydedilmiş bütçe ve inşaatı geri yükler, geçersiz kayıtları reddeder", () => {
    const current = startDemoUpgrade(createDemo(), "stadium", now);
    expect(parseDemo(JSON.stringify(current))).toEqual(current);
    expect(parseDemo("{")).toBeUndefined();
    expect(parseDemo(JSON.stringify({ ...current, facilities: {} }))).toBeUndefined();
    current.facilities.trainingGround.upgradeCompletesAt = current.facilities.stadium.upgradeCompletesAt;
    expect(parseDemo(JSON.stringify(current))).toBeUndefined();
  });
});

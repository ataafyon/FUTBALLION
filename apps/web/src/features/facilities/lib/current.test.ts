import { expect, it } from "vitest";
import { currentFacilities } from "./current";

it("bitiş anında seviyeyi bir kez artırır, gelecekteki inşaatı ve en yüksek seviyeyi korur", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  const stored = {
    trainingGround: { level: 2, upgradeCompletesAt: now.toISOString() },
    physioClinic: { level: 3, upgradeCompletesAt: "2026-12-02T10:00:01Z" },
    fitnessCenter: { level: 10, upgradeCompletesAt: "2026-12-02T09:00:00Z" },
  };
  const facilities = currentFacilities(stored, now);
  expect(facilities.trainingGround).toEqual({ level: 3, upgradeCompletesAt: null });
  expect(facilities.physioClinic).toEqual(stored.physioClinic);
  expect(facilities.fitnessCenter).toEqual({ level: 10, upgradeCompletesAt: null });
  expect(facilities.stadium).toEqual({ level: 1, upgradeCompletesAt: null });
  expect(currentFacilities(facilities, now)).toEqual(facilities);
  expect(stored.trainingGround.level).toBe(2);
});

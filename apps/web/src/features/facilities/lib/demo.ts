import {
  canStartUpgrade,
  completeUpgrades,
  startUpgrade,
  upgradeCost,
  upgradeDurationDays,
  type FacilitiesState,
} from "@futballion/facilities";
import type { FacilityType } from "@futballion/shared";

export const MAX_LEVEL = 10;
const DAY_MS = 86_400_000;

export interface FacilitiesDemo {
  budget: number;
  facilities: FacilitiesState;
}

export function createDemo(): FacilitiesDemo {
  return {
    budget: 1_000_000,
    facilities: {
      stadium: { level: 1, upgradeCompletesAt: null },
      trainingGround: { level: 1, upgradeCompletesAt: null },
      physioClinic: { level: 1, upgradeCompletesAt: null },
      fitnessCenter: { level: 1, upgradeCompletesAt: null },
      fanShop: { level: 1, upgradeCompletesAt: null },
      youthAcademy: { level: 1, upgradeCompletesAt: null },
    },
  };
}

export function completeDemoUpgrades(demo: FacilitiesDemo, now: Date): FacilitiesDemo {
  const facilities = completeUpgrades(demo.facilities, now);
  return facilities === demo.facilities ? demo : { ...demo, facilities };
}

export function startDemoUpgrade(demo: FacilitiesDemo, type: FacilityType, now: Date): FacilitiesDemo {
  const current = completeDemoUpgrades(demo, now);
  const { facilities, budget } = current;
  if (!canStartUpgrade(facilities, type, budget, now).ok) return current;

  return {
    budget: budget - upgradeCost(type, facilities[type].level + 1),
    facilities: startUpgrade(facilities, type, now),
  };
}

export function constructionProgress(level: number, deadline: string, now: Date) {
  const remainingMs = Math.max(0, Date.parse(deadline) - now.getTime());
  const durationMs = upgradeDurationDays(level + 1) * DAY_MS;
  const percent = Math.floor(Math.max(0, 1 - remainingMs / durationMs) * 100);
  const seconds = Math.ceil(remainingMs / 1000);
  const days = Math.floor(seconds / 86_400);
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

  return { percent, remaining: days > 0 ? `${days} gün ${clock}` : clock };
}

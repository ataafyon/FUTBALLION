import {
  canStartUpgrade,
  completeUpgrades,
  startUpgrade,
  upgradeCost,
  type FacilitiesState,
} from "@futballion/facilities";
import type { FacilityType } from "@futballion/shared";

export { FACILITY_MAX_LEVEL as MAX_LEVEL } from "@futballion/shared";
export { constructionProgress } from "./progress";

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

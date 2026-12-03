import { FACILITY_MIN_LEVEL, FACILITY_TYPES } from "@futballion/shared";
import { MAX_LEVEL, type FacilitiesDemo } from "./demo";

const KEY = "futballion.facilities.v1";

export function parseDemo(raw: string | null): FacilitiesDemo | undefined {
  if (!raw) return;
  try {
    const saved = JSON.parse(raw) as Partial<FacilitiesDemo> | null;
    if (!saved || typeof saved.budget !== "number" || !Number.isFinite(saved.budget)) return;
    const facilities = saved.facilities;
    if (!facilities) return;

    for (const type of FACILITY_TYPES) {
      const facility = facilities[type];
      if (!facility || !Number.isInteger(facility.level) || facility.level < FACILITY_MIN_LEVEL || facility.level > MAX_LEVEL) return;
      const deadline = facility.upgradeCompletesAt;
      if (deadline !== null && (
        facility.level === MAX_LEVEL || typeof deadline !== "string" || !Number.isFinite(Date.parse(deadline))
      )) return;
    }
    if (FACILITY_TYPES.filter((type) => facilities[type].upgradeCompletesAt !== null).length > 1) return;

    // Yalnızca sözleşmedeki tesisleri al.
    const { stadium, trainingGround, physioClinic, fitnessCenter, fanShop, youthAcademy } = facilities;
    return { budget: saved.budget, facilities: { stadium, trainingGround, physioClinic, fitnessCenter, fanShop, youthAcademy } };
  } catch {
    return undefined;
  }
}

export function loadDemo(): FacilitiesDemo | undefined {
  try {
    return parseDemo(window.localStorage.getItem(KEY));
  } catch {
    return undefined;
  }
}

export function saveDemo(demo: FacilitiesDemo) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(demo));
  } catch {
    // Depolama kapalıysa açık sayfadaki demo çalışmaya devam eder.
  }
}

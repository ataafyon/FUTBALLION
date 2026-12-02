import { completeUpgrades, type FacilitiesState } from "@futballion/facilities";
import { FACILITY_MIN_LEVEL, FACILITY_TYPES, type FacilityState } from "@futballion/shared";

type StoredFacilities = Partial<Record<keyof FacilitiesState, Partial<FacilityState>>>;

export function currentFacilities(stored: StoredFacilities | null, now: Date): FacilitiesState {
  const facilities = {} as FacilitiesState;
  for (const type of FACILITY_TYPES) {
    facilities[type] = {
      level: stored?.[type]?.level ?? FACILITY_MIN_LEVEL,
      upgradeCompletesAt: stored?.[type]?.upgradeCompletesAt ?? null,
    };
  }
  return completeUpgrades(facilities, now);
}

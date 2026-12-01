import type { FacilityState, FacilityType } from "@futballion/shared";
import { FACILITY_BALANCE as balance } from "./balance";

export type FacilitiesState = Record<FacilityType, FacilityState>;

function levelsAboveBase(level: number): number {
  if (!Number.isInteger(level) || level < balance.minLevel || level > balance.maxLevel) {
    throw new RangeError(`Tesis seviyesi ${balance.minLevel} ile ${balance.maxLevel} arasında bir tam sayı olmalı.`);
  }
  return level - balance.minLevel;
}

export function upgradeCost(type: FacilityType, toLevel: number): number {
  const steps = levelsAboveBase(toLevel);
  return balance[type].upgradeBase * steps * steps;
}

export function upgradeDurationDays(toLevel: number): number {
  return levelsAboveBase(toLevel);
}

/** Maç günü başına bakım gideri. */
export function maintenanceCost(type: FacilityType, level: number): number {
  const steps = levelsAboveBase(level);
  return balance[type].maintenanceBase * (steps + balance.minLevel);
}

function constructionBlock(state: FacilitiesState, type: FacilityType): string | undefined {
  if (state[type].level >= balance.maxLevel) {
    return `Bu tesis zaten en yüksek seviyede (${balance.maxLevel}).`;
  }
  if (Object.values(state).some((facility) => facility.upgradeCompletesAt !== null)) {
    return "Devam eden bir inşaat var.";
  }
}

export function canStartUpgrade(
  state: FacilitiesState,
  type: FacilityType,
  budget: number,
  now: Date,
): { ok: true } | { ok: false; reason: string } {
  const current = completeUpgrades(state, now);
  const reason = constructionBlock(current, type);
  if (reason) return { ok: false, reason };

  if (!Number.isFinite(budget) || budget < upgradeCost(type, current[type].level + 1)) {
    return { ok: false, reason: "Bütçe yetersiz." };
  }
  return { ok: true };
}

/** Çağıran taraf bütçeyi kontrol eder ve inşaat bedelini aynı işlemde düşer. */
export function startUpgrade(state: FacilitiesState, type: FacilityType, now: Date): FacilitiesState {
  const current = completeUpgrades(state, now);
  const reason = constructionBlock(current, type);
  if (reason) throw new Error(reason);

  const facility = current[type];
  const duration = upgradeDurationDays(facility.level + 1) * balance.millisecondsPerDay;
  return {
    ...current,
    [type]: {
      ...facility,
      upgradeCompletesAt: new Date(now.getTime() + duration).toISOString(),
    },
  };
}

export function completeUpgrades(state: FacilitiesState, now: Date): FacilitiesState {
  let completed = state;
  for (const type of Object.keys(state) as FacilityType[]) {
    const facility = state[type];
    const deadline = facility.upgradeCompletesAt;
    if (deadline !== null && Date.parse(deadline) <= now.getTime()) {
      if (completed === state) completed = { ...state };
      completed[type] = {
        level: Math.min(facility.level + 1, balance.maxLevel),
        upgradeCompletesAt: null,
      };
    }
  }
  return completed;
}

export function stadiumCapacity(level: number): number {
  return balance.stadium.capacity + levelsAboveBase(level) * balance.stadium.seatsPerLevel;
}

export function trainingMultiplier(level: number): number {
  return 1 + levelsAboveBase(level) * balance.trainingGround.growthPerLevel;
}

/** Sakatlık süresine uygulanan çarpan. */
export function injuryRecoveryMultiplier(level: number): number {
  return 1 - levelsAboveBase(level) * balance.physioClinic.durationReductionPerLevel;
}

/** Maçlar arası yenilenmeye eklenen kondisyon puanı. */
export function conditionRecoveryBonus(level: number): number {
  return levelsAboveBase(level) * balance.fitnessCenter.conditionPointsPerLevel / 48;
}

/** Maç günü başına brüt mağaza geliri. */
export function fanShopIncome(level: number): number {
  return (levelsAboveBase(level) + balance.minLevel) * balance.fanShop.incomePerLevel;
}

const numberFormat = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

export function facilityEffect(type: FacilityType, level: number): { label: string; value: string } {
  switch (type) {
    case "stadium":
      return { label: "Kapasite", value: `${numberFormat.format(stadiumCapacity(level))} kişi` };
    case "trainingGround":
      return { label: "Gelişim hızı", value: `${numberFormat.format(trainingMultiplier(level))} kat` };
    case "physioClinic":
      return { label: "Sakatlık süresi çarpanı", value: `${numberFormat.format(injuryRecoveryMultiplier(level))} kat` };
    case "fitnessCenter":
      return { label: "Enerji yenilenmesi", value: `+${numberFormat.format(conditionRecoveryBonus(level) * 48)} puan / 48 saat` };
    case "fanShop":
      return { label: "Maç günü geliri", value: `${numberFormat.format(fanShopIncome(level))} oyun parası` };
    case "youthAcademy":
      levelsAboveBase(level);
      return { label: "Oyuncu yetiştirme", value: "Kurallar henüz belirlenmedi" };
  }
}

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
    // Bozuk bir bitiş zamanı (NaN) tesisi sonsuza kadar kilitlemesin; bitmiş sayılır.
    const end = deadline === null ? null : Date.parse(deadline);
    if (end !== null && (!Number.isFinite(end) || end <= now.getTime())) {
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

/** Kondisyon merkezinin saatlik yenilenmeye eklediği kondisyon puanı (seviye başına puan 48 saate yayılır). */
export function conditionRecoveryBonus(level: number): number {
  return levelsAboveBase(level) * balance.fitnessCenter.conditionPointsPerLevel / 48;
}

/** Maç günü başına brüt mağaza geliri. */
export function fanShopIncome(level: number): number {
  return (levelsAboveBase(level) + balance.minLevel) * balance.fanShop.incomePerLevel;
}

function youthStep(level: number, atMin: number, atMax: number): number {
  const steps = levelsAboveBase(level);
  return Math.round(atMin + (atMax - atMin) * steps / (balance.maxLevel - balance.minLevel));
}

/** Akademide bir oyuncunun yetişme süresi (saat): seviye 1 → 240, seviye 10 → 72. */
export function youthTrainingHours(level: number): number {
  const { trainingHoursAtMin, trainingHoursAtMax } = balance.youthAcademy;
  return youthStep(level, trainingHoursAtMin, trainingHoursAtMax);
}

/** Akademiden çıkan oyuncunun tüm özellik değeri: seviye 1 → 40, seviye 10 → 50. */
export function youthAttributeValue(level: number): number {
  const { attributeAtMin, attributeAtMax } = balance.youthAcademy;
  return youthStep(level, attributeAtMin, attributeAtMax);
}

export const YOUTH_PLAYER_AGE = balance.youthAcademy.playerAge;

/** 221 saat → "9 gün 5 saat". */
export function formatTrainingHours(hours: number): string {
  const total = Math.max(0, Math.round(hours));
  const days = Math.floor(total / 24);
  const rest = total % 24;
  return [days > 0 ? `${days} gün` : "", rest > 0 ? `${rest} saat` : ""].filter(Boolean).join(" ") || "0 saat";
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
      return { label: "Maç günü geliri", value: `${numberFormat.format(fanShopIncome(level))} AS` };
    case "youthAcademy":
      return {
        label: "Oyuncu yetiştirme",
        value: `${formatTrainingHours(youthTrainingHours(level))}, güç ${youthAttributeValue(level)}`,
      };
  }
}

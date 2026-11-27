// Tesisler (GAME_DESIGN §10). Hepsi seviye 1'den başlar, en fazla 10.

export type FacilityType =
  | "stadium"
  | "trainingGround"
  | "physioClinic"
  | "fitnessCenter"
  | "fanShop"
  | "youthAcademy";

export const FACILITY_TYPES: readonly FacilityType[] = [
  "stadium",
  "trainingGround",
  "physioClinic",
  "fitnessCenter",
  "fanShop",
  "youthAcademy",
];

export const FACILITY_LABELS: Record<FacilityType, string> = {
  stadium: "Stadyum",
  trainingGround: "Antrenman sahası",
  physioClinic: "Fizik tedavi kliniği",
  fitnessCenter: "Kondisyon merkezi",
  fanShop: "Taraftar mağazası",
  youthAcademy: "Gençlik akademisi",
};

export interface FacilityState {
  /** 1–10 */
  level: number;
  /** Devam eden inşaatın bitiş zamanı (ISO tarih); inşaat yoksa null. */
  upgradeCompletesAt: string | null;
}

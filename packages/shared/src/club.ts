import type { FacilityState, FacilityType } from "./facility";

// --- Logo (GAME_DESIGN §1) ---

export type CrestShape = "shield" | "round" | "diamond" | "hexagon" | "classic";
export type CrestPattern = "solid" | "stripes" | "hoops" | "diagonal" | "halves" | "chevron";
export type CrestSymbol =
  | "none"
  | "lion"
  | "eagle"
  | "wolf"
  | "bull"
  | "star"
  | "crown"
  | "ball"
  | "anchor"
  | "lightning";

/** Oyun içi editörle yapılan logo. Renkler "#rrggbb". */
export interface DesignedCrest {
  type: "designed";
  shape: CrestShape;
  pattern: CrestPattern;
  symbol: CrestSymbol;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  /** Logonun üzerindeki kısaltma, genelde kulübün shortName'i. */
  text: string;
}

/** Menajerin yüklediği resim. */
export interface UploadedCrest {
  type: "uploaded";
  url: string;
}

export type Crest = DesignedCrest | UploadedCrest;

export interface KitColors {
  primary: string;
  secondary: string;
}

export interface Club {
  id: string;
  worldId: string;
  leagueId: string;
  /** Örn. "Yıldızspor" */
  name: string;
  /** Örn. "YLD" (3 harf) */
  shortName: string;
  crest: Crest;
  kits: { home: KitColors; away: KitColors };
  /** null ise kulübü bot yönetir. */
  managerId: string | null;
  budget: number;
  facilities: Record<FacilityType, FacilityState>;
}

export interface Manager {
  id: string;
  displayName: string;
  /** Son giriş (ISO tarih). Uzun süre girmeyenin kulübü bota geçer. */
  lastActiveAt: string;
}

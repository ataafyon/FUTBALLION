import type { MatchScript, TeamInfo } from "@futballion/match-script";
import type { RenderQuality } from "../quality/quality";
import { lightingFor, type Lighting } from "./lighting/environment";
import type { Advertisement } from "./perimeter/advertising";
import type { MowingPattern } from "./pitch/grass";
import type { CrowdDensity } from "./stands/layout";

export const stadiumVariants = {
  league: { label: "Standart Lig", rows: 18, roofScale: 1, lights: 1, density: "high", pattern: "vertical", lighting: "night", brand: "FUTBALLION" },
  premium: { label: "Premium Arena", rows: 23, roofScale: 1.2, lights: 1.22, density: "full", pattern: "checker", lighting: "night", brand: "FUTBALLION" },
  training: { label: "Antrenman Sahası", rows: 4, roofScale: 0, lights: 0.9, density: "sparse", pattern: "vertical", lighting: "day", brand: "FUTBALLION" },
  final: { label: "Kupa Finali", rows: 18, roofScale: 1, lights: 1.32, density: "full", pattern: "center-ring", lighting: "night", brand: "FUTBALLION KUPASI" },
} as const;

export type StadiumVariant = keyof typeof stadiumVariants;

export interface StadiumConfig {
  name: string;
  crest: Pick<TeamInfo, "shortName" | "primaryColor" | "secondaryColor">;
  seatColors: readonly [string, string];
  grassColor: string;
  pattern: MowingPattern;
  ads: readonly Advertisement[];
  lighting: Lighting;
  crowdDensity: CrowdDensity;
  structure: { rows: number; roofScale: number; lights: number };
  scoreboardBrand: string;
  cornerFlag: { background: string; foreground: string; crest: string };
  quality: RenderQuality;
}

export function stadiumConfigFor(
  match: Pick<MatchScript, "matchId"> & { kickoffAt?: number; venue?: StadiumVariant },
  homeClub: TeamInfo,
): StadiumConfig {
  const variant = stadiumVariants[match.venue ?? "league"];
  const { name, shortName, primaryColor, secondaryColor } = homeClub;
  return {
    name: `${name} Stadyumu`,
    crest: { shortName, primaryColor, secondaryColor },
    seatColors: [primaryColor, secondaryColor],
    grassColor: "#52792a",
    pattern: variant.pattern,
    ads: [
      { text: variant.brand, accent: primaryColor, scroll: true },
      { text: name.toLocaleUpperCase("tr-TR"), accent: secondaryColor, scroll: true },
    ],
    lighting: match.kickoffAt === undefined ? variant.lighting : lightingFor(match.kickoffAt),
    crowdDensity: variant.density,
    structure: { rows: variant.rows, roofScale: variant.roofScale, lights: variant.lights },
    scoreboardBrand: variant.brand,
    cornerFlag: { background: primaryColor, foreground: secondaryColor, crest: shortName },
    quality: "high",
  };
}

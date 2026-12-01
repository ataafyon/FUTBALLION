// Maç raporu "Analiz" sekmesinin görüntüleme verisi (GEL-05, saf ve testli).
// Yalnızca olgular: bölge payı, koridorlar, rol uyumu, xT. Öneri veya yorum cümlesi üretilmez.
import {
  PITCH_BANDS, PITCH_LANES,
  type AnalysisSide, type AttackCorridor, type MatchAnalysis, type MatchResult, type Role,
} from "@futballion/shared";

export const ZONE_TOP_COUNT = 3;
export const THREAT_TOP_COUNT = 3;

/** Takımın kendi bakışıyla şerit adları (0 = kendi kalesi, 5 = rakip ceza sahası). */
export const BAND_NAMES = [
  "Kendi ceza sahası", "Savunma bölgesi", "Orta saha (geri)",
  "Orta saha (ileri)", "Hücum bölgesi", "Rakip ceza sahası",
] as const;
/** Takımın kendi bakışıyla koridor adları (0 = sol kanat). */
export const LANE_NAMES = ["sol kanat", "sol iç", "merkez", "sağ iç", "sağ kanat"] as const;
export const CORRIDOR_LABELS: Record<AttackCorridor, string> = { left: "Sol", center: "Merkez", right: "Sağ" };
const CORRIDORS: AttackCorridor[] = ["left", "center", "right"];

/** Ev sahibinin bakışıyla bölge indeksini (band * 5 + lane) verilen takımın bakışına çevirir. */
export function zoneFor(side: AnalysisSide, homeIndex: number) {
  const band = Math.floor(homeIndex / PITCH_LANES);
  const lane = homeIndex % PITCH_LANES;
  return side === "home"
    ? { band, lane }
    : { band: PITCH_BANDS - 1 - band, lane: PITCH_LANES - 1 - lane };
}

export function zoneName(side: AnalysisSide, homeIndex: number): string {
  const { band, lane } = zoneFor(side, homeIndex);
  return `${BAND_NAMES[band]} · ${LANE_NAMES[lane]}`;
}

/** 0–1 → yüzde (tam sayı). */
export function percent(value: number): number {
  return Math.round(value * 100);
}

/**
 * Isı haritası: satır = koridor (ev sahibinin solu üstte), sütun = şerit (ev sahibi soldan sağa hücum eder).
 * Her hücrede ev sahibinin payı; deplasmanın payı 100 − değer.
 */
export function heatmapRows(analysis: Pick<MatchAnalysis, "zoneControl">) {
  return Array.from({ length: PITCH_LANES }, (_, lane) =>
    Array.from({ length: PITCH_BANDS }, (_, band) => {
      const index = band * PITCH_LANES + lane;
      const home = analysis.zoneControl[index] ?? 0.5;
      return { index, home: percent(home), away: 100 - percent(home) };
    }));
}

/** Takımın en üstün olduğu bölgeler (kendi payı en yüksek), takımın kendi bakışıyla adlandırılır. */
export function strongestZones(analysis: Pick<MatchAnalysis, "zoneControl">, side: AnalysisSide, count = ZONE_TOP_COUNT) {
  return analysis.zoneControl
    .map((home, index) => ({ index, share: side === "home" ? home : 1 - home }))
    .sort((a, b) => b.share - a.share || a.index - b.index)
    .slice(0, count)
    .map(({ index, share }) => ({ index, name: zoneName(side, index), share: percent(share) }));
}

/** Toplamı tam 100 yapan yüzdeler (en büyük kalan yöntemi). Atak yoksa hepsi 0. */
export function wholePercents(counts: readonly number[]): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) return counts.map(() => 0);
  const raw = counts.map((count) => (count / total) * 100);
  const floors = raw.map(Math.floor);
  let missing = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = raw.map((value, index) => ({ index, rest: value - floors[index]! }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) {
    if (missing <= 0) break;
    floors[index]!++;
    missing--;
  }
  return floors;
}

export function corridorRows(analysis: Pick<MatchAnalysis, "corridors">, side: AnalysisSide) {
  const data = analysis.corridors[side];
  const shares = wholePercents(CORRIDORS.map((corridor) => data[corridor].attacks));
  return CORRIDORS.map((corridor, index) => ({
    corridor,
    label: CORRIDOR_LABELS[corridor],
    attacks: data[corridor].attacks,
    shots: data[corridor].shots,
    share: shares[index]!,
  }));
}

/** "Demir (CB) ST'de %57 uyumla oynadı" — rol kısaltmalarının harf adları ince ünlüyle biter: hep 'de. */
export function roleFitText(name: string, role: Role, slotRole: Role, fit: number): string {
  return `${name} (${role}) ${slotRole}'de %${percent(fit)} uyumla oynadı`;
}

export function roleFitRows(
  analysis: Pick<MatchAnalysis, "roleFit">, side: AnalysisSide, nameOf: (id: string) => string,
) {
  return analysis.roleFit[side].map(({ playerId, role, slotRole, fit }) => ({
    playerId,
    text: roleFitText(nameOf(playerId), role, slotRole, fit),
    lostPower: 100 - percent(fit),
  }));
}

/** Takımın en çok tehdit (xT) yaratan oyuncuları. */
export function topThreats(
  analysis: Pick<MatchAnalysis, "threat">,
  playerIds: ReadonlySet<string>,
  nameOf: (id: string) => string,
  count = THREAT_TOP_COUNT,
) {
  return Object.entries(analysis.threat)
    .filter(([id]) => playerIds.has(id))
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, "en"))
    .slice(0, count)
    .map(([playerId, value]) => ({ playerId, name: nameOf(playerId), value }));
}

/**
 * Bir takımın maçta sahaya çıkan (veya kadrosundaki) oyuncuları: kayıtlı ilk 11, takımın olaylarındaki
 * oyuncular ve giren yedekler, varsa kulübün kadrosu. xT listesini takıma ayırmak için kullanılır.
 */
export function sidePlayerIds(
  result: Pick<MatchResult, "homeTeamId" | "awayTeamId" | "events" | "lineups">,
  side: AnalysisSide,
  squad: readonly { id: string }[] = [],
): Set<string> {
  const teamId = side === "home" ? result.homeTeamId : result.awayTeamId;
  const ids = new Set<string>(squad.map(({ id }) => id));
  for (const id of result.lineups?.[side]?.playerIds ?? []) if (id) ids.add(id);
  for (const event of result.events) {
    if (event.teamId !== teamId) continue;
    if (event.playerId) ids.add(event.playerId);
    if (event.replacementId) ids.add(event.replacementId);
  }
  return ids;
}

const xtFormat = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatThreat(value: number): string {
  return `${xtFormat.format(value)} xT`;
}

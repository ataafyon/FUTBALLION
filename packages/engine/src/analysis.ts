// Maç analizi (GEL-05): "Neden kazandın / kaybettin".
// Motorun zaten hesapladığı değerlerden olguları toplar. Hiç rastgele sayı çekmez,
// olayları ve skoru değiştirmez. Öneri veya yorum üretmez; yorumu menajer yapar.
import {
  PITCH_BANDS, PITCH_LANES, mirrorZone,
  type AnalysisSide, type AttackCorridor, type MatchAnalysis, type Role, type Zone,
} from "@futballion/shared";

const ZONE_COUNT = PITCH_BANDS * PITCH_LANES;
const indexOf = ({ band, lane }: Zone) => band * PITCH_LANES + lane;
const ZONES: Zone[] = Array.from({ length: ZONE_COUNT }, (_, index) => ({
  band: Math.floor(index / PITCH_LANES) as Zone["band"],
  lane: (index % PITCH_LANES) as Zone["lane"],
}));

/**
 * xT tablosunun kaynağı dışarıdan bir veri seti değil, motorun kendi taban değerleridir
 * (pitch.ts → playOpenAttack): 50 puanlık iki takım arasında bir bant ilerleme olasılığı 0,86;
 * rakip ceza sahasındaki şutun gol olasılığı 0,159. Lisans gerektirmez.
 */
export const XT_BASELINE = { progress: 0.86, shotQuality: 0.159 } as const;

/**
 * Beklenen tehdit (xT; fikir Karun Singh, 2018, değerler bu motora göre hesaplanır):
 * topa bir bantta sahip olmanın atağı gole çevirme olasılığı. Takımın kendi bakışıyla band 0–5.
 * Band 5 = şut kalitesi; her geri bant bir ilerleme adımı daha uzaktır.
 */
export const EXPECTED_THREAT: readonly number[] = Array.from({ length: PITCH_BANDS }, (_, band) =>
  XT_BASELINE.shotQuality * XT_BASELINE.progress ** (PITCH_BANDS - 1 - band));

/** Açık oyun atağı orta sahadan (band 2) başlar. */
export const ATTACK_ORIGIN_BAND = 2;

type Corridors = MatchAnalysis["corridors"];
type FitRow = MatchAnalysis["roleFit"][AnalysisSide][number];

/** Maç parçaları arasında saklanan ara toplamlar (JSON'a çevrilebilir). */
export interface AnalysisState {
  minutes: number;
  /** Ev sahibinin bölge güç payının dakika toplamı. */
  control: number[];
  corridors: Corridors;
  threat: Record<string, number>;
  roleFit: Record<AnalysisSide, FitRow[]>;
}

function emptyCorridors(): Record<AttackCorridor, { attacks: number; shots: number }> {
  return { left: { attacks: 0, shots: 0 }, center: { attacks: 0, shots: 0 }, right: { attacks: 0, shots: 0 } };
}

export function createAnalysisState(): AnalysisState {
  return {
    minutes: 0,
    control: new Array<number>(ZONE_COUNT).fill(0),
    corridors: { home: emptyCorridors(), away: emptyCorridors() },
    threat: {},
    roleFit: { home: [], away: [] },
  };
}

function copyCorridors(corridors: Corridors[AnalysisSide]): Corridors[AnalysisSide] {
  return { left: { ...corridors.left }, center: { ...corridors.center }, right: { ...corridors.right } };
}

/** Kopya döner. Analizden önce başlamış bir maçın kaydında ara toplam yoksa sıfırdan başlar. */
export function copyAnalysisState(state: AnalysisState | undefined): AnalysisState {
  if (!state) return createAnalysisState();
  return {
    minutes: state.minutes,
    control: [...state.control],
    corridors: { home: copyCorridors(state.corridors.home), away: copyCorridors(state.corridors.away) },
    threat: { ...state.threat },
    roleFit: { home: state.roleFit.home.map((row) => ({ ...row })), away: state.roleFit.away.map((row) => ({ ...row })) },
  };
}

type ZoneStrength = { attack: number; defense: number };

/** Ev sahibinin bölgesi → deplasmanın kendi bakışıyla aynı fiziksel bölge (her dakika yeniden hesaplanmaz). */
const MIRRORED = ZONES.map((zone) => indexOf(mirrorZone(zone)));

/**
 * Ev sahibinin bölge payları: iki takımın aynı fiziksel bölgedeki hücum + savunma gücü.
 * Saha gücü yalnızca kadro veya talimat değişince değiştiği için motor bunu o anlarda bir kez hesaplar.
 */
export function controlShares(home: readonly ZoneStrength[], away: readonly ZoneStrength[]): number[] {
  const shares = new Array<number>(ZONE_COUNT);
  for (let index = 0; index < ZONE_COUNT; index++) {
    const own = home[index]!;
    const rival = away[MIRRORED[index]!]!;
    const homePower = own.attack + own.defense;
    const total = homePower + rival.attack + rival.defense;
    shares[index] = total === 0 ? 0.5 : homePower / total;
  }
  return shares;
}

/** Bir dakikayı ekler (toplama sırası maç parçalara bölünse de aynı kalır). */
export function recordControl(state: AnalysisState, shares: readonly number[]) {
  state.minutes++;
  const { control } = state;
  for (let index = 0; index < ZONE_COUNT; index++) control[index] = control[index]! + shares[index]!;
}

/** Takımın kendi bakışıyla: lane 0–1 sol, 2 merkez, 3–4 sağ. */
export function corridorOf(lane: number): AttackCorridor {
  return lane <= 1 ? "left" : lane === 2 ? "center" : "right";
}

type AttackingPlayer = { id: string; isKeeper: boolean; attacking: readonly number[]; attack: number };

/**
 * Bir açık oyun atağı: koridor, şut ve xT artışı.
 * xT artışı (ulaşılan bant − orta saha), topun ulaştığı bölgede hücum etkisi olan oyunculara
 * etkileri (bölge etkisi × hücum değeri) oranında paylaştırılır.
 */
export function recordAttack(
  state: AnalysisState,
  side: AnalysisSide,
  attack: { lane: number; reached: number; shot: boolean },
  players: readonly AttackingPlayer[],
) {
  const corridor = state.corridors[side][corridorOf(attack.lane)];
  corridor.attacks++;
  if (attack.shot) corridor.shots++;

  if (attack.reached <= ATTACK_ORIGIN_BAND) return;
  const gain = EXPECTED_THREAT[attack.reached]! - EXPECTED_THREAT[ATTACK_ORIGIN_BAND]!;
  const target = attack.reached * PITCH_LANES + attack.lane;
  const weight = (player: AttackingPlayer) => player.isKeeper ? 0 : player.attacking[target]! * player.attack;
  let total = 0;
  for (const player of players) total += weight(player);
  if (!(total > 0)) return;
  const { threat } = state;
  for (const player of players) {
    const share = weight(player);
    if (share > 0) threat[player.id] = (threat[player.id] ?? 0) + gain * share / total;
  }
}

/** Sahaya çıkan oyuncunun yerine uyumu. Tam uyumlular (1) listelenmez; her oyuncu bir kez yazılır. */
export function recordFit(
  state: AnalysisState,
  side: AnalysisSide,
  player: { id: string; slotRole: Role; fit: number },
  natural: Role,
) {
  if (player.fit >= 1 || state.roleFit[side].some(({ playerId }) => playerId === player.id)) return;
  state.roleFit[side].push({ playerId: player.id, role: natural, slotRole: player.slotRole, fit: player.fit });
}

function round(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function finishAnalysis(state: AnalysisState | undefined): MatchAnalysis {
  const { minutes, control, corridors, threat, roleFit } = copyAnalysisState(state);
  const byFit = (rows: FitRow[]) => rows
    .map((row) => ({ ...row, fit: round(row.fit, 2) }))
    .sort((a, b) => a.fit - b.fit || a.playerId.localeCompare(b.playerId, "en"));
  return {
    zoneControl: control.map((sum) => round(minutes === 0 ? 0.5 : sum / minutes, 3)),
    corridors,
    roleFit: { home: byFit(roleFit.home), away: byFit(roleFit.away) },
    threat: Object.fromEntries(Object.entries(threat)
      .map(([id, value]) => [id, round(value, 4)] as const)
      .filter(([, value]) => value > 0)
      .sort(([a], [b]) => a.localeCompare(b, "en"))),
  };
}

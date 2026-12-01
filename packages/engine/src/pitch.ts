import {
  FORMATION_SLOTS, PITCH_BANDS, PITCH_LANES, defaultRoleForPosition, mirrorZone, roleFit, roleLine,
  zoneDistance, type AttributeKey, type Formation, type Role, type TeamInstructions, type Zone,
} from "@futballion/shared";
import type { SimulationPlayer } from "./tactics";

const LANES = [0, 1, 2, 3, 4] as const;
const BANDS = [0, 1, 2, 3, 4, 5] as const;
const ZONES = BANDS.flatMap((band) => LANES.map((lane) => ({ band, lane })));
const INFLUENCE = [1, 0.5, 0.2];
const OUTFIELD_SLOTS = 10;
const indexOf = ({ band, lane }: Zone) => band * PITCH_LANES + lane;
const COVERAGE = ZONES.map((origin) => ZONES.map((zone) => INFLUENCE[zoneDistance(origin, zone)] ?? 0));

export function slotPlayers(lineup: readonly SimulationPlayer[], formation: Formation) {
  return FORMATION_SLOTS[formation].flatMap((slot, index) => {
    const player = lineup[index];
    const slotted = player && slotPlayer(player, slot);
    return slotted ? [slotted] : [];
  });
}

export function slotPlayer(player: SimulationPlayer, { role, zone }: { role: Role; zone: Zone }) {
  const natural = player.role ?? defaultRoleForPosition(player.position);
  if ((natural === "GK") !== (role === "GK")) return;
  return {
    ...player, position: roleLine(role), slotRole: role, zone, fit: roleFit(natural, { role, zone }), naturalRole: natural,
  };
}

type SlottedPlayer = ReturnType<typeof slotPlayers>[number];
type Strength = { attack: number; defense: number; finish: number; cross: number; aerial: number };

function skill(player: SimulationPlayer, key: AttributeKey) {
  return player.attributes?.[key] ?? player.rating;
}

function shift(zone: Zone, delta: number): Zone {
  return { ...zone, band: Math.min(PITCH_BANDS - 1, Math.max(0, zone.band + delta)) as Zone["band"] };
}

function supportsAttack(role: Role) {
  return roleLine(role) === "MF" || ["LB", "RB", "LWB", "RWB"].includes(role);
}

export function preparePitchPlayer(player: SlottedPlayer, instructions: TeamInstructions) {
  const lineShift = instructions.defensiveLine === "high" ? 1 : instructions.defensiveLine === "low" ? -1 : 0;
  const defending = roleLine(player.slotRole) === "DF" ? shift(player.zone, lineShift) : player.zone;
  const styleShift = instructions.style === "attacking" ? 1 : instructions.style === "defensive" ? -1 : 0;
  const attacking = supportsAttack(player.slotRole) ? shift(defending, styleShift) : defending;
  const attackCoverage = COVERAGE[indexOf(attacking)]!;
  const settledCoverage = COVERAGE[indexOf(defending)]!;
  // İleri çıkan oyuncu top kaybında eski bölgesini hemen kapatamaz.
  const defenseCoverage = attacking === defending ? settledCoverage
    : settledCoverage.map((weight, index) => 0.75 * weight + 0.25 * attackCoverage[index]!);
  const scale = player.fit * Math.min(100, Math.max(0, player.condition ?? 100)) / 100;
  const value = (key: AttributeKey) => skill(player, key) * scale;
  return {
    id: player.id,
    fit: player.fit,
    origin: player.zone,
    isKeeper: player.slotRole === "GK",
    attacking: attackCoverage,
    defending: defenseCoverage,
    attack: (value("passing") + value("dribbling") + value("decisions")) / 3,
    defense: (value("tackling") + value("marking") + value("positioning")) / 3,
    finish: 0.6 * value("finishing") + 0.25 * value("positioning") + 0.15 * value("heading"),
    cross: value("crossing"),
    aerial: 0.25 * value("finishing") + 0.25 * value("positioning") + 0.5 * value("heading"),
    reflexes: value("reflexes"),
  };
}

type PitchPlayer = ReturnType<typeof preparePitchPlayer>;

export function pitchStrength(players: readonly PitchPlayer[]) {
  const zones: Strength[] = ZONES.map(() => ({ attack: 0, defense: 0, finish: 0, cross: 0, aerial: 0 }));
  let reflexes = 0;
  let outfield = 0;
  let fitSum = 0;
  let holdingPlayers = 0;
  let outletPlayers = 0;
  for (const player of players) {
    if (player.isKeeper) {
      reflexes = player.reflexes;
      continue;
    }
    outfield++;
    fitSum += player.fit;
    holdingPlayers += Number(player.origin.band === 2);
    outletPlayers += Number(player.origin.band === 4);
    for (let index = 0; index < zones.length; index++) {
      const zone = zones[index]!;
      const influence = player.attacking[index]!;
      zone.attack += influence * player.attack;
      zone.defense += player.defending[index]! * player.defense;
      zone.finish += influence * player.finish;
      zone.cross += influence * player.cross;
      zone.aerial += influence * player.aerial;
    }
  }
  const cohesion = outfield ? fitSum / outfield : 0;
  // Geçiş yapısını ön savunma ve hücum orta sahasının doluluğu belirler.
  const holding = holdingPlayers / OUTFIELD_SLOTS - 0.14;
  const outlets = outletPlayers / OUTFIELD_SLOTS - 0.13;
  const spread = Math.max(0.08, Math.hypot(holding, outlets));
  return { zones, players, reflexes, cohesion, holding: holding / spread, outlets: outlets / spread };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

type PitchStrength = ReturnType<typeof pitchStrength>;

export function attackAccess(own: PitchStrength, rival: PitchStrength) {
  // Uyum, bir atak başlatmak için pas bağlantısı bulmayı kolaylaştır.
  const cohesionEdge = own.cohesion - rival.cohesion;
  // Ön savunmada yoğunlaşan rakibe karşı ilerideki pas seçenekleri avantaj sağlar.
  const shapeEdge = own.outlets * rival.holding - own.holding * rival.outlets;
  return clamp(1 + 1.75 * cohesionEdge + 0.175 * shapeEdge, 0.2, 1.7);
}

export function playOpenAttack(
  own: PitchStrength,
  rival: PitchStrength,
  instructions: TeamInstructions,
  early: boolean,
  advantage: number,
  roll: () => number,
  goalRoll: number,
  scorerRoll: number,
) {
  const attack = (zone: Zone) => own.zones[indexOf(zone)]!;
  const defense = (zone: Zone) => rival.zones[indexOf(mirrorZone(zone))]!.defense;
  const weights = LANES.map((lane) => {
    const zone = { band: 3, lane } as const;
    return attack(zone).attack ** 2 / (35 + defense(zone));
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total === 0) return;
  let choice = roll() * total;
  const lane = LANES.find((lane) => (choice -= weights[lane]!) < 0) ?? 4;

  const long = instructions.passing === "long";
  const press = early && instructions.pressing === "high" ? 1.12 : 1;
  let zone: Zone = { band: long ? 4 : 3, lane };
  // Analiz (GEL-05): atak orta sahadan (band 2) başlar; topun en son ulaştığı bant.
  let reached = 2;
  for (const band of long ? [4, 5] as const : [3, 4, 5] as const) {
    zone = { band, lane };
    const power = attack(zone).attack * (band >= 4 ? press : 1);
    const progress = clamp(0.86 + (power - defense(zone)) * 0.0012 + advantage, 0.15, 0.98);
    const passPenalty = long && band === 4 ? 0.20 : 0;
    if (power === 0 || roll() >= progress - passPenalty) return { zone, lane, reached, shot: false };
    reached = band;
  }

  const wide = lane === 0 || lane === 4;
  const target: Zone = wide ? { band: 5, lane: lane === 0 ? 1 : 3 } : zone;
  const finishing = wide ? (attack(zone).cross + attack(target).aerial) / 2 : attack(target).finish;
  const quality = clamp(0.159 + (finishing - defense(target)) * 0.00165 +
    (50 - rival.reflexes) * 0.0015 + advantage, 0.005, 0.65);
  const shot = finishing > 0;
  if (finishing === 0 || goalRoll >= quality) return { zone: target, lane, reached, shot };

  const targetIndex = indexOf(target);
  const weightsAtGoal = own.players.map((player) =>
    player.isKeeper ? 0 : player.attacking[targetIndex]! * (wide ? player.aerial : player.finish));
  let scorerChoice = scorerRoll * weightsAtGoal.reduce((sum, weight) => sum + weight, 0);
  const scorer = own.players.find((_, index) => (scorerChoice -= weightsAtGoal[index]!) < 0);
  return { zone: target, lane, reached, shot, scorerId: scorer?.id };
}

import type { Zone } from "./zone";
import type { Position } from "./player";

export const ROLES = [
  "GK", "CB", "LB", "RB", "LWB", "RWB", "DM", "CM", "LM", "RM", "AM", "LW", "RW", "ST",
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  GK: "Kaleci",
  CB: "Stoper",
  LB: "Sol bek",
  RB: "Sağ bek",
  LWB: "Sol kanat bek",
  RWB: "Sağ kanat bek",
  DM: "Ön libero",
  CM: "Merkez orta saha",
  LM: "Sol orta saha",
  RM: "Sağ orta saha",
  AM: "Ofansif orta saha (10 numara)",
  LW: "Sol kanat",
  RW: "Sağ kanat",
  ST: "Santrfor",
};

const ROLE_LINES: Record<Role, Position> = {
  GK: "GK",
  CB: "DF", LB: "DF", RB: "DF", LWB: "DF", RWB: "DF",
  DM: "MF", CM: "MF", LM: "MF", RM: "MF", AM: "MF",
  LW: "FW", RW: "FW", ST: "FW",
};

const DEFAULT_ROLES: Record<Position, Role> = { GK: "GK", DF: "CB", MF: "CM", FW: "ST" };

export function roleLine(role: Role): Position {
  return ROLE_LINES[role];
}

export function defaultRoleForPosition(position: Position): Role {
  return DEFAULT_ROLES[position];
}

export const ROLE_HOME_ZONE: Readonly<Record<Role, Readonly<Zone>>> = {
  GK: { band: 0, lane: 2 },
  CB: { band: 1, lane: 2 }, LB: { band: 1, lane: 0 }, RB: { band: 1, lane: 4 },
  LWB: { band: 2, lane: 0 }, RWB: { band: 2, lane: 4 }, DM: { band: 2, lane: 2 },
  CM: { band: 3, lane: 2 }, LM: { band: 3, lane: 0 }, RM: { band: 3, lane: 4 },
  AM: { band: 4, lane: 2 }, LW: { band: 4, lane: 0 }, RW: { band: 4, lane: 4 },
  ST: { band: 5, lane: 2 },
};

const ROLE_FIT = {
  exact: 1,
  goalkeeperMismatch: 0.30,
  minimum: 0.35,
  base: 0.97,
  distancePenalty: 0.10,
  laneWeight: 0.5,
} as const;

/** 0004 §4. İlk 11 için kaleci uygunluğu ayrıca doğrulanır. */
export function roleFit(natural: Role, slot: { role: Role; zone: Zone }): number {
  if (natural === slot.role) return ROLE_FIT.exact;
  if (natural === "GK" || slot.role === "GK") return ROLE_FIT.goalkeeperMismatch;

  const home = ROLE_HOME_ZONE[natural];
  const distance = Math.abs(home.band - slot.zone.band) +
    ROLE_FIT.laneWeight * Math.abs(home.lane - slot.zone.lane);
  return Math.max(ROLE_FIT.minimum, ROLE_FIT.base - ROLE_FIT.distancePenalty * distance);
}

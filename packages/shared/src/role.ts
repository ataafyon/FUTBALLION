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

const OPPOSITE_SIDE_ROLES: Partial<Record<Role, Role>> = {
  LB: "RB", RB: "LB",
  LWB: "RWB", RWB: "LWB",
  LM: "RM", RM: "LM",
  LW: "RW", RW: "LW",
};

const NEARBY_ROLE_PAIRS: readonly (readonly [Role, Role])[] = [
  ["LB", "LWB"], ["RB", "RWB"], ["CM", "DM"], ["CM", "AM"],
  ["LM", "LW"], ["RM", "RW"], ["AM", "ST"],
];

/** 0004 §4. İlk 11 için kaleci uygunluğu ayrıca doğrulanır. */
export function roleFit(natural: Role, slot: Role): number {
  if (natural === slot) return 1;
  if (natural === "GK" || slot === "GK") return 0.3;
  if (NEARBY_ROLE_PAIRS.some(([a, b]) =>
    (natural === a && slot === b) || (natural === b && slot === a))) return 0.9;
  if (OPPOSITE_SIDE_ROLES[natural] === slot) return 0.85;

  const naturalLine = roleLine(natural);
  const slotLine = roleLine(slot);
  const distant = (naturalLine === "DF" && slotLine === "FW") ||
    (naturalLine === "FW" && slotLine === "DF");
  // Tabloda ayrıca belirtilmeyen aynı hat eşleşmeleri de 0,70 alır.
  return distant ? 0.5 : 0.7;
}

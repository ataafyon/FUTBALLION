import { createRng } from "@futballion/engine";

type Vector = readonly [number, number, number];
type Finish = "primary" | "secondary" | "skin" | "hair" | "dark" | "sole" | "glove";
export type Shape = "oval" | "limb" | "hem" | "body" | "head" | "boot" | "close" | "medium" | "bald" | "full";
type PartKind = "head" | "hair" | "neck" | "torso" | "shorts" | "upperArm" | "forearm"
  | "hand" | "thigh" | "calf" | "sock" | "boot" | "sole" | "trim" | "face";

export interface MechPose {
  torsoLean: number;
  head: number;
  shoulderL: number;
  elbowL: number;
  shoulderR: number;
  elbowR: number;
  hipL: number;
  kneeL: number;
  hipR: number;
  kneeR: number;
}

export type MechRole = "player" | "goalkeeper" | "referee";
export const FIGURE_HEIGHT = 1.825;
const HIP_HEIGHT = 0.858;
export const SKIN_COLORS = ["#f4cfad", "#e3ae88", "#ce9068", "#a76746", "#815036", "#563422"] as const;
export const HAIR_COLORS = ["#201916", "#463027", "#75513a", "#b7894a", "#923f2a"] as const;
export const HAIR_STYLES = ["close", "medium", "bald", "full"] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

export function figureAppearance(id: string) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  const rng = createRng(hash);
  return {
    skin: SKIN_COLORS[Math.floor(rng() * SKIN_COLORS.length)],
    hair: HAIR_COLORS[Math.floor(rng() * HAIR_COLORS.length)],
    style: HAIR_STYLES[Math.floor(rng() * HAIR_STYLES.length)],
    heightScale: 0.96 + rng() * 0.08,
  };
}

export interface Part {
  kind: PartKind;
  shape: Shape;
  at: Vector;
  size: Vector;
  finish: Finish;
}

export interface Joint {
  at: Vector;
  number?: number;
  angle?: keyof MechPose;
  parts: Part[];
  children?: Joint[];
}

const part = (kind: PartKind, shape: Shape, at: Vector, size: Vector, finish: Finish): Part =>
  ({ kind, shape, at, size, finish });

// Figür +Z yönüne bakar. Kalça grubu tüm pozun köküdür.
const arm = (side: "L" | "R", gloves: boolean): Joint => ({
  at: [side === "L" ? 0.174 : -0.174, 0.445, 0.012],
  angle: `shoulder${side}`,
  parts: [
    part("upperArm", "hem", [0.013 * (side === "L" ? 1 : -1), -0.056, 0], [0.141, 0.21, 0.155], "primary"),
    part("trim", "limb", [0.013 * (side === "L" ? 1 : -1), -0.148, 0], [0.122, 0.028, 0.135], "secondary"),
    part("upperArm", "limb", [0, -0.198, 0], [0.105, 0.18, 0.106], "skin"),
  ],
  children: [{
    at: [0, -0.255, 0], angle: `elbow${side}`,
    parts: [
      part("forearm", "limb", [0, -0.106, 0], [0.091, 0.273, 0.097], "skin"),
      part("hand", "oval", [0, -0.247, 0.008], gloves ? [0.119, 0.154, 0.107] : [0.074, 0.113, 0.067], gloves ? "glove" : "skin"),
    ],
  }],
});

const leg = (side: "L" | "R"): Joint => ({
  at: [side === "L" ? 0.097 : -0.097, 0, 0], angle: `hip${side}`,
  parts: [
    part("shorts", "hem", [0, -0.119, 0], [0.199, 0.329, 0.23], "secondary"),
    part("thigh", "limb", [0, -0.292, 0], [0.143, 0.301, 0.15], "skin"),
  ],
  children: [{
    at: [0, -0.404, 0], angle: `knee${side}`,
    parts: [
      part("calf", "limb", [0, -0.038, 0], [0.109, 0.202, 0.115], "skin"),
      part("sock", "limb", [0, -0.219, 0], [0.129, 0.403, 0.137], "primary"),
      part("trim", "limb", [0, -0.071, 0], [0.13, 0.044, 0.138], "secondary"),
      part("boot", "boot", [0, -0.394, 0.058], [0.118, 0.108, 0.251], "dark"),
      part("sole", "boot", [0, -0.445, 0.066], [0.12, 0.018, 0.25], "sole"),
    ],
  }],
});

export function createFigure(role: MechRole, number?: number, style: HairStyle = "close"): Joint {
  const numbered = role !== "referee" && number !== undefined && Number.isSafeInteger(number) && number >= 0 && number <= 999;
  return {
    at: [0, HIP_HEIGHT, 0],
    number: numbered ? number : undefined,
    parts: [part("shorts", "oval", [0, 0.842 - HIP_HEIGHT, 0], [0.36, 0.177, 0.224], "secondary")],
    children: [
      {
        at: [0, 0.916 - HIP_HEIGHT, 0], angle: "torsoLean",
        parts: [
          part("torso", "body", [0, 0.269, 0], [0.406, 0.598, 0.224], "primary"),
          part("trim", "oval", [0, 0.549, 0.026], [0.146, 0.046, 0.142], "secondary"),
        ],
        children: [
          {
            at: [0, 0.559, 0.026], angle: "head",
            parts: [
              part("neck", "limb", [0, 0.011, 0], [0.106, 0.172, 0.107], "skin"),
              part("head", "head", [0, 0.205, 0], [0.164, 0.25, 0.183], "skin"),
              part("face", "oval", [0, 0.185, 0.088], [0.036, 0.055, 0.051], "skin"),
              ...[-1, 1].map((side) => part("face", "oval", [side * 0.08, 0.176, -0.003], [0.035, 0.06, 0.044], "skin")),
              part("hair", style, [0, 0.25, -0.007], style === "full" ? [0.194, 0.2, 0.225] : [0.175, 0.2, 0.201], style === "bald" ? "skin" : "hair"),
            ],
          },
          arm("L", role === "goalkeeper"),
          arm("R", role === "goalkeeper"),
        ],
      },
      leg("L"),
      leg("R"),
    ],
  };
}

export function visitFigure(
  joint: Joint,
  pose: Readonly<Partial<MechPose>>,
  visit: (joint: Joint, radians: number, depth: number) => void,
  depth = 0,
): void {
  const angle = joint.angle ? pose[joint.angle] : undefined;
  visit(joint, angle !== undefined && Number.isFinite(angle) ? angle : 0, depth);
  joint.children?.forEach((child) => visitFigure(child, pose, visit, depth + 1));
}

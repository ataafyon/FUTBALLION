
type Vector = readonly [number, number, number];
type Finish = "primary" | "secondary" | "metal" | "dark" | "glove";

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

export interface Part {
  at: Vector;
  size: Vector;
  finish: Finish;
}

export interface Joint {
  at: Vector;
  angle?: keyof MechPose;
  parts: Part[];
  children?: Joint[];
}

const box = (at: Vector, size: Vector, finish: Finish): Part => ({ at, size, finish });

// The figure faces +Z. Its anatomical left is +X.
const arm = (side: "L" | "R", gloves: boolean): Joint => ({
  at: [side === "L" ? 0.245 : -0.245, 0.43, 0],
  angle: `shoulder${side}`,
  parts: [
    box([0, -0.06, 0], [0.155, 0.25, 0.18], "primary"),
  ],
  children: [{
    at: [0, -0.29, 0],
    angle: `elbow${side}`,
    parts: [
      box([0, -0.08, 0], [0.105, 0.25, 0.12], "metal"),
      box([0, -0.23, 0.01], gloves ? [0.14, 0.16, 0.16] : [0.095, 0.125, 0.105], gloves ? "glove" : "metal"),
    ],
  }],
});

const leg = (side: "L" | "R"): Joint => ({
  at: [side === "L" ? 0.105 : -0.105, 0.91, 0],
  angle: `hip${side}`,
  parts: [
    box([0, -0.13, 0], [0.19, 0.36, 0.21], "secondary"),
    box([0, -0.34, 0], [0.14, 0.16, 0.16], "metal"),
  ],
  children: [{
    at: [0, -0.4, 0],
    angle: `knee${side}`,
    parts: [
      box([0, -0.19, 0], [0.135, 0.43, 0.15], "primary"),
      box([0, -0.455, 0.055], [0.145, 0.11, 0.265], "dark"),
    ],
  }],
});

const digitSegments = [
  "abcdef", "bc", "abdeg", "abcdg", "bcfg",
  "acdfg", "acdefg", "abc", "abcdefg", "abcdfg",
];
const segmentPositions = [
  [0, 0.107, true], [0.048, 0.054, false], [0.048, -0.054, false],
  [0, -0.107, true], [-0.048, -0.054, false], [-0.048, 0.054, false],
  [0, 0, true],
] as const;

function backNumber(number: number): Part[] {
  if (!Number.isSafeInteger(number) || number < 0 || number > 999) return [];
  const digits = String(number);
  return [
    box([0, 0.31, -0.181], [digits.length * 0.143 + 0.032, 0.285, 0.016], "dark"),
    ...Array.from(digits).flatMap((digit, index) =>
      segmentPositions.flatMap(([x, y, horizontal], segment) => {
        if (!digitSegments[Number(digit)].includes("abcdefg"[segment])) return [];
        const offset = (index - (digits.length - 1) / 2) * 0.143;
        return [box([-offset - x, 0.31 + y, -0.193], horizontal ? [0.077, 0.021, 0.009] : [0.021, 0.077, 0.009], "metal")];
      }),
    ),
  ];
}

export function createFigure(role: MechRole, number?: number): Joint {
  return {
    at: [0, 0, 0],
    parts: [box([0, 0.94, 0], [0.38, 0.22, 0.26], "secondary")],
    children: [
      {
        at: [0, 1.04, 0],
        angle: "torsoLean",
        parts: [
          box([0, 0.23, 0], [0.45, 0.53, 0.35], "primary"),
          ...(role !== "referee" && number !== undefined ? backNumber(number) : []),
        ],
        children: [
          {
            at: [0, 0.51, 0],
            angle: "head",
            parts: [
              box([0, 0, 0], [0.12, 0.15, 0.12], "metal"),
              box([0, 0.13, 0], [0.205, 0.24, 0.21], "metal"),
              box([0, 0.217, -0.017], [0.205, 0.066, 0.19], "dark"),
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

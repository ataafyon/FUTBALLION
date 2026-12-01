// 2D saha (GÖR-25): ölçülü çizgiler, kenar payı, forma renkleri, top çizimi. Saf ve testli.
// Görüntü sonuca dokunmaz; top konumu 3D sahneyle aynı fonksiyonlardan gelir.
import { kitColors } from "@futballion/kits";
import { positionsAt } from "@futballion/match-motion";
import { actionAt, type MatchScript, type PitchPoint, type ScriptAction, type TeamInfo } from "@futballion/match-script";
import { GOAL_DEPTH, GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH } from "../../match-3d/scene/geometry";
import { ballRelease, prepareGoalStaging, stagedBallAt, stagedGoalAt } from "./staging";

/** Saha çevresinde bırakılan pay (metre): kenardaki oyuncu işaretleri kesilmez, kaleler görünür. */
export const PITCH_MARGIN = 3;
export const VIEW_LENGTH = PITCH_LENGTH + PITCH_MARGIN * 2;
export const VIEW_WIDTH = PITCH_WIDTH + PITCH_MARGIN * 2;
/** Oyuncu işaretinin çapı (metre). */
export const MARKER_SIZE = 4.2;
export const BALL_SIZE = 1.5;

const PENALTY_AREA = { depth: 16.5, width: 40.32 };
const GOAL_AREA = { depth: 5.5, width: 18.32 };
const PENALTY_SPOT = 11;
const CENTER_CIRCLE = 9.15;
const CORNER_ARC = 1;

/** Saha koordinatını (metre) görüntü yüzdesine çevirir; 3 m pay dahil. */
export function pitchPercent(x: number, y: number) {
  return {
    left: ((x + PITCH_MARGIN) / VIEW_LENGTH) * 100,
    top: ((y + PITCH_MARGIN) / VIEW_WIDTH) * 100,
  };
}

/**
 * SVG saha çizgileri (görünüm kutusu metre cinsinden, payla: 0..111 × 0..74).
 * Uluslararası ölçüler: ceza sahası 16,5 × 40,32 m, kale alanı 5,5 × 18,32 m, penaltı noktası 11 m,
 * orta yuvarlak ve ceza sahası yayı 9,15 m, korner yayı 1 m, kale 7,32 × 2 m (saha dışında).
 */
export function pitchMarkings() {
  const m = PITCH_MARGIN;
  const midY = m + PITCH_WIDTH / 2;
  const ends = [
    { side: "home" as const, line: m, dir: 1 },
    { side: "away" as const, line: m + PITCH_LENGTH, dir: -1 },
  ];
  const box = (line: number, dir: number, depth: number, width: number) => ({
    x: dir === 1 ? line : line - depth, y: midY - width / 2, width: depth, height: width,
  });
  // Ceza sahası yayı: penaltı noktasından 9,15 m, ceza sahası çizgisinin dışında kalan kısım.
  const arcHalf = Math.sqrt(CENTER_CIRCLE ** 2 - (PENALTY_AREA.depth - PENALTY_SPOT) ** 2);
  return {
    outline: { x: m, y: m, width: PITCH_LENGTH, height: PITCH_WIDTH },
    halfway: { x: m + PITCH_LENGTH / 2, y1: m, y2: m + PITCH_WIDTH },
    centerCircle: { cx: m + PITCH_LENGTH / 2, cy: midY, r: CENTER_CIRCLE },
    centerSpot: { cx: m + PITCH_LENGTH / 2, cy: midY },
    ends: ends.map(({ side, line, dir }) => {
      const edge = line + dir * PENALTY_AREA.depth;
      return {
        side,
        penaltyArea: box(line, dir, PENALTY_AREA.depth, PENALTY_AREA.width),
        goalArea: box(line, dir, GOAL_AREA.depth, GOAL_AREA.width),
        penaltySpot: { cx: line + dir * PENALTY_SPOT, cy: midY },
        penaltyArc: `M ${edge} ${midY - arcHalf} A ${CENTER_CIRCLE} ${CENTER_CIRCLE} 0 0 ${dir === 1 ? 1 : 0} ${edge} ${midY + arcHalf}`,
        goal: { x: dir === 1 ? line - GOAL_DEPTH : line, y: midY - GOAL_WIDTH / 2, width: GOAL_DEPTH, height: GOAL_WIDTH },
      };
    }),
    cornerArcs: [
      [m, m, 1, 1], [m + PITCH_LENGTH, m, -1, 1], [m, m + PITCH_WIDTH, 1, -1], [m + PITCH_LENGTH, m + PITCH_WIDTH, -1, -1],
    ].map(([x, y, dx, dy]) => {
      // Merkez köşe noktası; yay sahanın içine doğru bükülür.
      const sweep = dx! * dy! > 0 ? 1 : 0;
      return `M ${x! + dx! * CORNER_ARC} ${y} A ${CORNER_ARC} ${CORNER_ARC} 0 0 ${sweep} ${x} ${y! + dy! * CORNER_ARC}`;
    }),
  };
}

function luminance(hex: string) {
  const channel = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG kontrast oranı (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

export interface MarkerColors {
  background: string;
  text: string;
}

/** İşaret renkleri: 3D ile aynı forma seçimi (kitColors); kaleciler kendi renginde; yazı en okunaklı renk. */
export function markerColors(teams: { home: TeamInfo; away: TeamInfo }) {
  const kits = kitColors(teams.home, teams.away);
  const pick = ({ color, numberColor }: { color: string; numberColor: string }): MarkerColors => ({ background: color, text: numberColor });
  return {
    home: pick(kits.home), away: pick(kits.away),
    homeGoalkeeper: pick(kits.homeGoalkeeper), awayGoalkeeper: pick(kits.awayGoalkeeper),
  };
}

export function playerMarkerColors(
  colors: ReturnType<typeof markerColors>, player: { side: "home" | "away"; role: string },
): MarkerColors {
  if (player.role === "GK") return player.side === "home" ? colors.homeGoalkeeper : colors.awayGoalkeeper;
  return colors[player.side];
}

/**
 * Top konumu: 3D sahneyle aynı (MatchScene3D): gol sahnesi varsa ondan, yoksa stagedBallAt;
 * vuruş anı ayak/kafa temasından (ballRelease, kök hareketiyle).
 */
export function createBallTracker(script: MatchScript) {
  const goals = prepareGoalStaging(script);
  let lastAction: ScriptAction | undefined;
  let release: ReturnType<typeof ballRelease>;
  let first = true;
  return (position: number) => {
    const time = Math.max(0, position);
    const action = actionAt(script, position);
    if (first || action !== lastAction) {
      first = false;
      lastAction = action;
      release = ballRelease(script, action, true);
    }
    const motion = positionsAt(script, time);
    const goal = stagedGoalAt(goals, time);
    return { ball: goal?.ball ?? stagedBallAt(script, action, time, motion.ball, release), motion, action };
  };
}

/**
 * Topun çizimi: gölge yerdeki gerçek yerde; top yükseldikçe yukarı kayar ve büyür.
 * Top bir oyuncu işaretinin üstüne düşerse numarayı kapatmasın diye işaretin önüne (kenarına) itilir:
 * oyuncudan topa doğru, top tam ortadaysa oyuncunun baktığı yöne.
 */
export function ballDisplay(
  ball: PitchPoint & { z: number },
  players: readonly (PitchPoint & { facing?: number })[],
) {
  const lift = Math.min(6, Math.max(0, ball.z)) * 0.6;
  let drawn = { x: ball.x, y: ball.y - lift };
  const clearance = MARKER_SIZE / 2 + BALL_SIZE * 0.35;
  for (const player of players) {
    const dx = drawn.x - player.x;
    const dy = drawn.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= clearance) continue;
    const angle = distance > 0.05 ? Math.atan2(dy, dx) : player.facing ?? 0;
    drawn = { x: player.x + Math.cos(angle) * clearance, y: player.y + Math.sin(angle) * clearance };
  }
  return {
    ball: drawn,
    shadow: { x: ball.x, y: ball.y },
    scale: 1 + Math.min(6, Math.max(0, ball.z)) * 0.08,
    airborne: ball.z > 0.3,
  };
}

/** Top sahibi: topa en yakın oyuncu, top yerdeyse ve 1,5 m içindeyse. */
export function ballHolder(
  ball: PitchPoint & { z: number },
  players: Record<string, PitchPoint>,
): string | undefined {
  if (ball.z > 1) return undefined;
  let best: string | undefined;
  let bestDistance = 1.5;
  for (const [id, point] of Object.entries(players)) {
    const distance = Math.hypot(point.x - ball.x, point.y - ball.y);
    if (distance <= bestDistance) {
      best = id;
      bestDistance = distance;
    }
  }
  return best;
}

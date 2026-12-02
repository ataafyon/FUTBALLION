// Maç sonucundan haberin "konusunu" (senaryo) ve şablonların kullanacağı bilgileri çıkarır.
import type { MatchEvent, MatchResult } from "@futballion/shared";

export type NewsScenario =
  | "hatTrick"
  | "goalless"
  | "lateWinner"
  | "lateEqualizer"
  | "thrashing"
  | "goalFest"
  | "draw"
  | "homeWin"
  | "awayWin";

/** Bu dakikada veya sonrasında atılan gol "son dakika golü" sayılır. */
export const LATE_GOAL_MINUTE = 85;
/** En az bu kadar farkla kazanmak "fark atmak" sayılır. */
export const THRASHING_MARGIN = 3;
/** Toplam en az bu kadar gol "gol yağmuru" sayılır. */
export const GOAL_FEST_TOTAL = 5;
export const HAT_TRICK_GOALS = 3;

/** Şablonların kullandığı bilgiler. Senaryoya uymayan alanlar boş metin ("") olur. */
export interface NewsContext {
  scenario: NewsScenario;
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
  /** Ev sahibi önce: "2-1" */
  score: string;
  total: number;
  winner: string;
  loser: string;
  /** Kazanan önce: "3-0". Beraberlikte score ile aynı. */
  winScore: string;
  awayWin: boolean;
  /** Son golün dakikası (gol olayı yoksa 0). */
  minute: number;
  /** Hat-trick yapan oyuncunun adı. */
  scorer: string;
  /** Son dakikada eşitliği yakalayan takım ve golü yiyen takım. */
  equalizer: string;
  other: string;
}

function lastGoal(goals: readonly MatchEvent[]): MatchEvent | null {
  let last: MatchEvent | null = null;
  for (const goal of goals) {
    if (last === null || goal.minute >= last.minute) last = goal;
  }
  return last;
}

/** Kazanan takımda 3+ gol atan ve adı bilinen oyuncu (en çok gol atan, eşitlikte ilk). */
function findHatTrick(
  goals: readonly MatchEvent[],
  winnerId: string | null,
  playerNames: Readonly<Record<string, string>>,
): string {
  if (winnerId === null) return "";
  const counts = new Map<string, number>();
  for (const goal of goals) {
    if (goal.teamId !== winnerId || goal.playerId === undefined) continue;
    counts.set(goal.playerId, (counts.get(goal.playerId) ?? 0) + 1);
  }
  let best = "";
  let bestCount = 0;
  for (const [playerId, count] of counts) {
    const name = Object.hasOwn(playerNames, playerId) ? playerNames[playerId] : undefined;
    if (count >= HAT_TRICK_GOALS && count > bestCount && name) {
      best = name;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Senaryo öncelik sırası: hat-trick → golsüz → son dakika galibiyeti → son dakika beraberliği
 * → fark → gol yağmuru → beraberlik → ev galibiyeti → deplasman galibiyeti.
 * Hat-trick için oyuncu adı (playerNames) verilmeli ve hat-trick yapan takım kazanmalı.
 */
export function buildNewsContext(
  result: MatchResult,
  homeName: string,
  awayName: string,
  playerNames: Readonly<Record<string, string>> = {},
): NewsContext {
  const { homeGoals, awayGoals } = result;
  const total = homeGoals + awayGoals;
  const margin = Math.abs(homeGoals - awayGoals);
  const isDraw = homeGoals === awayGoals;
  const homeWon = homeGoals > awayGoals;
  const winnerId = isDraw ? null : homeWon ? result.homeTeamId : result.awayTeamId;
  const nameOf = (teamId: string) => (teamId === result.homeTeamId ? homeName : awayName);

  const goals = result.events.filter((event) => event.type === "goal");
  const final = lastGoal(goals);
  const scorer = findHatTrick(goals, winnerId, playerNames);
  const isLate = final !== null && final.minute >= LATE_GOAL_MINUTE;

  let scenario: NewsScenario;
  if (scorer) scenario = "hatTrick";
  else if (total === 0) scenario = "goalless";
  else if (isLate && margin === 1 && final.teamId === winnerId) scenario = "lateWinner";
  else if (isLate && isDraw) scenario = "lateEqualizer";
  else if (margin >= THRASHING_MARGIN) scenario = "thrashing";
  else if (total >= GOAL_FEST_TOTAL) scenario = "goalFest";
  else if (isDraw) scenario = "draw";
  else scenario = homeWon ? "homeWin" : "awayWin";

  const equalizer = scenario === "lateEqualizer" && final ? nameOf(final.teamId) : "";
  return {
    scenario,
    home: homeName,
    away: awayName,
    homeGoals,
    awayGoals,
    score: `${homeGoals}-${awayGoals}`,
    total,
    winner: isDraw ? "" : homeWon ? homeName : awayName,
    loser: isDraw ? "" : homeWon ? awayName : homeName,
    winScore: `${Math.max(homeGoals, awayGoals)}-${Math.min(homeGoals, awayGoals)}`,
    awayWin: !isDraw && !homeWon,
    minute: final?.minute ?? 0,
    scorer,
    equalizer,
    other: equalizer === "" ? "" : equalizer === homeName ? awayName : homeName,
  };
}

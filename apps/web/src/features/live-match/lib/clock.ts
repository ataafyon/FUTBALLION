import { actionAt, ballProgress, matchTimeAt, type MatchScript, type ScriptAction } from "@futballion/match-script";

export type PlaybackRate = 1 | 2 | 4;

export interface Playback {
  position: number;
  anchoredAt: number;
  rate: PlaybackRate;
  playing: boolean;
  followingLive: boolean;
}

export function livePosition(duration: number, startAt: number, now: number) {
  return Math.min(duration, Math.max(0, now - startAt));
}

export function playbackPosition(playback: Playback, duration: number, now: number, startAt?: number) {
  const limit = startAt === undefined ? duration : livePosition(duration, startAt, now);
  if (startAt !== undefined && playback.followingLive) return limit;
  const elapsed = playback.playing ? Math.max(0, now - playback.anchoredAt) * playback.rate : 0;
  return Math.min(limit, Math.max(0, playback.position + elapsed));
}

export function matchFrame(script: MatchScript, position: number, subtitleCount = 3) {
  const action = actionAt(script, position);
  const index = action ? script.actions.indexOf(action) : -1;
  const played = script.actions.slice(0, index + 1);
  const subtitles = played.filter((item) => item.highlight).slice(-subtitleCount);
  let score = { home: 0, away: 0 };
  for (let i = index; i >= 0; i--) {
    const previous = script.actions[i]!;
    if (position < previous.t + previous.duration) continue;
    score = previous.score;
    break;
  }
  const extraTime = played.some((item) => item.kind === "extra_time");
  const inShootout = played.some((item) => item.kind === "shootout_start");
  const kicks = played.filter((item) => item.kind === "shootout_result");
  const shootout = inShootout ? kicks.at(-1)?.shootout ?? { home: 0, away: 0 } : undefined;
  return {
    extraTime,
    shootout,
    kicks,
    action,
    subtitles,
    score,
    ...matchTimeAt(script, position),
    goal: action?.kind === "goal" && position < action.t + action.duration,
  };
}

/**
 * Geçen süre: 1. dakika "00:00"–"00:59", 46. dakika (ikinci yarı) "45:00"dan başlar.
 * Kupa uzatmasında maç dakikası, penaltı serisinde bölüm adı gösterilir.
 */
export function matchTimeLabel({ minute, second, extraTime, shootout }: { minute: number; second: number; extraTime?: boolean; shootout?: { home: number; away: number } }) {
  if (shootout) return "Penaltılar";
  if (extraTime) return minute + "′ · Uzatma";
  if (minute > 90) return `90+${minute - 90}`;
  if (minute < 1) return "00:00";
  return `${String(minute - 1).padStart(2, "0")}:${String(second).padStart(2, "0")}`;
}

export function actionProgress(action: ScriptAction, position: number) {
  return Math.min(1, Math.max(0, (position - action.t) / action.duration));
}

export function ballAt(script: MatchScript, action: ScriptAction | undefined, position: number) {
  if (action?.ball) {
    const { from, to } = action.ball;
    const progress = ballProgress(action, position);
    return { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress };
  }
  for (let i = action ? script.actions.indexOf(action) - 1 : -1; i >= 0; i--) {
    const ball = script.actions[i]?.ball;
    if (ball) return ball.to;
  }
  return { x: 52.5, y: 34 };
}

/** Skor ve kontroller için saniyede en fazla dört düzenli yayın. */
export function subscribeToClock(publish: () => void) {
  publish();
  const timer = setInterval(publish, 250);
  return () => clearInterval(timer);
}

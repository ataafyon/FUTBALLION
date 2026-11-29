import { createRng } from "@futballion/engine";
import { PITCH_BANDS, PITCH_LANES, type MatchEvent, type MatchResult, type Zone } from "@futballion/shared";
import type { ActionKind, MatchScript, PitchPoint, ScriptAction, ScriptPlayer, Side, TeamInfo } from "../types";

type Draft = Omit<ScriptAction, "id" | "t" | "minute">;
type Teams = Record<Side, TeamInfo>;
type BuildOptions = { speed?: number; matchId?: string };

const CENTER = { x: 52.5, y: 34 };
const opponent = (side: Side): Side => side === "home" ? "away" : "home";
const pitch = (side: Side, x: number, y: number): PitchPoint =>
  side === "home" ? { x, y } : { x: 105 - x, y: 68 - y };
const zoneOf = (event?: MatchEvent) => {
  const zone = (event as (MatchEvent & { zone?: Zone }) | undefined)?.zone;
  if (zone && Number.isInteger(zone.band) && zone.band >= 0 && zone.band < PITCH_BANDS
    && Number.isInteger(zone.lane) && zone.lane >= 0 && zone.lane < PITCH_LANES) return zone;
};
const zonePoint = (side: Side, zone: Zone) =>
  pitch(side, (zone.band + 0.5) * 105 / PITCH_BANDS, (zone.lane + 0.5) * 68 / PITCH_LANES);

const shotKinds = new Set<ActionKind>(["shot", "header", "penalty"]);
const timedKicks = new Set<ActionKind>(["pass", "long_ball", "kickoff", "corner", "free_kick"]);
const QUIET_WINDUP_MS = 300;

/**
 * Oyuncu listesi, motor olaylarındaki kimlikleri kullanan ilk 11'leri içerir.
 * speed=2 oynatma süresini yarıya indirir. matchId verilmezse takımlar ve seed kullanılır.
 */
export function buildScript(
  result: MatchResult,
  teams: Teams,
  players: readonly ScriptPlayer[],
  seed: number,
  { speed = 1, matchId = `${result.homeTeamId}:${result.awayTeamId}:${seed}` }: BuildOptions = {},
): MatchScript {
  if (!Number.isFinite(speed) || speed <= 0 || !Number.isFinite(2000 / speed)) {
    throw new RangeError("Oynatma hızı pozitif ve sonlu olmalı.");
  }

  const rng = createRng(seed);
  const active = {
    home: players.filter((player) => player.side === "home"),
    away: players.filter((player) => player.side === "away"),
  };
  const actions: ScriptAction[] = [];
  const drafts: Draft[] = [];
  let score = { home: 0, away: 0 };
  let position = CENTER;
  let holder: ScriptPlayer | undefined;
  let elapsed = 0;

  function pick(side: Side, ...excluded: (ScriptPlayer | undefined)[]): ScriptPlayer | undefined {
    const candidates = active[side].filter((player) => !excluded.includes(player));
    const outfield = candidates.filter((player) => player.role !== "GK");
    const pool = outfield.length ? outfield : candidates;
    return pool[Math.floor(rng() * pool.length)];
  }

  function emit(
    kind: ActionKind,
    side: Side | null,
    commentary: string,
    seconds: number,
    actor?: ScriptPlayer,
    target?: ScriptPlayer,
    to?: PitchPoint,
    height = 0,
    highlight = true,
  ) {
    if (kind === "goal" && side) score = { ...score, [side]: score[side] + 1 };
    const distance = to ? Math.hypot(to.x - position.x, to.y - position.y) : 0;
    const shot = shotKinds.has(kind);
    const kick = shot || timedKicks.has(kind);
    const windup = kick ? (highlight ? 450 : QUIET_WINDUP_MS) : 0;
    const metresPerSecond = shot ? 28 : kick ? (height ? 20 : 15) : 6;
    const duration = highlight && distance > 0
      ? windup + Math.max(1, Math.round(distance / metresPerSecond * 1000))
      : seconds * 1000;
    drafts.push({
      kind, side, commentary, duration, score, highlight,
      ...(to && kick && { windupMs: distance > 0 ? windup : 0 }),
      ...(actor && { actor: actor.id }),
      ...(target && { target: target.id }),
      ...(to && distance > 0 && { ball: { from: position, to, height } }),
    });
    if (to) position = to;
  }

  function kickoff(side: Side) {
    position = CENTER;
    const actor = pick(side);
    holder = pick(side, actor) ?? actor;
    emit("kickoff", side, "Santra yapıldı.", 3, actor, holder === actor ? undefined : holder, pitch(side, 46, 32));
  }

  function giveBall(player: ScriptPlayer | undefined, side: Side, to: PitchPoint) {
    if (holder && holder.side !== side) {
      emit("interception", side, "Araya girdi, topu aldı.", 0.65, player, holder, to);
    } else if (holder && player && player !== holder) {
      const long = Math.hypot(to.x - position.x, to.y - position.y) > 24;
      emit(long ? "long_ball" : "pass", side, long ? "Topu ileriye gönderdi." : "Pasını verdi.",
        0.5, holder, player, to, long ? 3 : 0);
    } else {
      emit("dribble", side, "Topla ilerliyor.", 0.5, player ?? holder, undefined, to);
    }
    holder = player;
  }

  function attack(side: Side, scorer: ScriptPlayer | undefined, event: MatchEvent, restart?: MatchEvent) {
    const goal = event.type === "goal";
    const setPiece = event.type === "penalty_missed" ? "penalty" : event.setPiece;
    const zone = zoneOf(event);
    const strike = zone ? zonePoint(side, zone) : pitch(side, setPiece === "penalty" ? 94 : 90, 28 + rng() * 12);
    const setup = pick(side, scorer) ?? scorer;
    const finisher = scorer ?? setup;
    const advance = side === "home" ? 1 : -1;
    const approach = { x: Math.max(4, Math.min(101, strike.x - advance * 18)), y: strike.y };
    if (holder?.side !== side) {
      emit("interception", side, "Araya girdi, topu aldı.", 0.65, setup, holder);
      holder = setup;
    }
    giveBall(pick(side, holder, scorer) ?? setup, side,
      { x: (position.x + approach.x) / 2, y: strike.y < 34 ? strike.y + 12 : strike.y - 12 });
    giveBall(finisher, side, approach);
    if (setPiece === "corner" || setPiece === "free_kick") {
      const origin = zoneOf(restart);
      position = origin ? zonePoint(side, origin) : setPiece === "corner" ? pitch(side, 105, 0) : approach;
      const taker = active[side].find(({ id }) => id === restart?.playerId) ?? setup;
      emit(setPiece, side, setPiece === "corner" ? "Korner kullanıldı." : "Serbest vuruş kullanıldı.",
        1, taker, finisher, strike, setPiece === "corner" ? 4 : 2);
    } else {
      giveBall(finisher, side, strike);
    }
    const keeper = active[opponent(side)].find((player) => player.role === "GK");
    const saved = !goal && event.type !== "penalty_missed" && keeper !== undefined && rng() < 0.5;
    const kind = setPiece === "penalty" ? "penalty" : setPiece === "corner" ? "header" : "shot";
    emit(kind, side, kind === "penalty" ? "Penaltı vuruşu!" : kind === "header" ? "Kafa vuruşu!" : "Şutunu çekti!",
      0.5, finisher, undefined, pitch(side, goal ? 105.5 : saved ? 103 : 105, goal || saved ? 34 : 43), 1);
    if (goal) {
      emit("goal", side, "Gol! Top ağlarda.", 1.2, scorer);
      emit("celebration", side, "Gol sevinci başladı.", 6, scorer);
      kickoff(opponent(side));
    } else if (saved) {
      emit("save", opponent(side), "Kaleci topu kurtardı.", 2, keeper);
      holder = keeper;
    } else {
      emit(event.type === "penalty_missed" ? "penalty_missed" : "miss", side,
        event.type === "penalty_missed" ? "Penaltı gol olmadı." : "Top auta çıktı.", 2, scorer);
      holder = undefined;
    }
  }

  function restartAfterMiss(side: Side) {
    // Kale vuruşunda duran top kale sahasına alınır.
    position = pitch(side, 5.5, 34);
    const kicker = active[side].find((player) => player.role === "GK") ?? pick(side);
    holder = pick(side, kicker) ?? kicker;
    emit("free_kick", side, "Kale vuruşu kullanıldı.", 5, kicker, holder === kicker ? undefined : holder, pitch(side, 30, 34), 2);
  }

  function quietPlay() {
    const side = holder?.side ?? (rng() < 0.5 ? "home" : "away");
    holder ??= pick(side);
    const receiver = pick(side, holder);
    const move = (metres: number) => {
      const angle = Math.atan2(CENTER.y - position.y, CENTER.x - position.x) + (rng() - 0.5) * 0.8;
      return { x: position.x + Math.cos(angle) * metres, y: position.y + Math.sin(angle) * metres };
    };
    if (holder && receiver && rng() < 0.5) {
      emit("pass", side, "", 1, holder, receiver, move(10.5), 0, false);
      const next = pick(side, receiver) ?? holder;
      emit("pass", side, "", 1, receiver, next, move(10.5), 0, false);
      holder = next;
    } else {
      emit("dribble", side, "", 2, holder, undefined, move(12), 0, false);
    }
  }

  const events = [...result.events].sort((a, b) => a.minute - b.minute);
  const lastMinute = Math.max(90, events.at(-1)?.minute ?? 90);
  let eventIndex = 0;
  let restart: MatchEvent | undefined;
  kickoff("home");
  for (let minute = 1; minute <= lastMinute; minute++) {
    if (minute === 46) kickoff("away");
    while (events[eventIndex]?.minute === minute) {
      const event = events[eventIndex++]!;
      const side = event.teamId === result.homeTeamId ? "home" : "away";
      const actor = active[side].find((player) => player.id === event.playerId) ?? pick(side);
      switch (event.type) {
        case "goal":
        case "chance":
        case "penalty_missed":
          attack(side, actor, event, restart);
          restart = undefined;
          if (!holder) restartAfterMiss(opponent(side));
          break;
        case "corner":
        case "free_kick":
        case "penalty": {
          const next = events[eventIndex];
          if (next?.minute === minute && next.teamId === event.teamId
            && (next.setPiece === event.type || (event.type === "penalty" && next.type === "penalty_missed"))) {
            restart = event;
            break;
          }
          const zone = zoneOf(event);
          position = zone ? zonePoint(side, zone) : pitch(side, 85, 34);
          const defensive = event.type === "free_kick" && zone !== undefined && zone.band < PITCH_BANDS / 2;
          const commentary = { corner: "Korner kullanıldı.", free_kick: "Serbest vuruş kullanıldı.", penalty: "Penaltı vuruşu!" };
          holder = pick(side, actor) ?? actor;
          const to = defensive ? { x: position.x + (side === "home" ? 25.5 : -25.5), y: position.y }
            : pitch(side, event.type === "penalty" ? 105 : 94, 34);
          emit(event.type, side, defensive ? "" : commentary[event.type], 2, actor, holder, to, defensive ? 0 : 3, !defensive);
          break;
        }
        case "yellow":
        case "red": {
          const previous = drafts.at(-1);
          if (!(event.type === "red" && previous?.kind === "yellow_card" && previous.actor === actor?.id && previous.side === side)) {
            const victimSide = opponent(side);
            const victim = holder?.side === victimSide ? holder : pick(victimSide);
            if (victim !== holder) giveBall(victim, victimSide, position);
            emit("foul", side, "Hakem faulü verdi.", 3, actor, victim);
          }
          emit(event.type === "yellow" ? "yellow_card" : "red_card", side,
            event.type === "yellow" ? "Hakem sarı kart gösterdi." : "Hakem kırmızı kart gösterdi.", 4, actor);
          break;
        }
        case "injury":
          emit("injury", side, "Oyuncu sakatlık geçirdi.", 4, actor);
          if (holder === actor) holder = undefined;
          break;
      }
      if (actor && (event.type === "injury" || event.type === "red")) {
        active[side] = active[side].filter((player) => player !== actor);
        if (holder === actor) holder = undefined;
      }
    }

    if (minute === 45) emit("half_time", null, "İlk yarı sona erdi.", 4);
    if (minute === lastMinute) emit("full_time", null, "Maç sona erdi.", 4);
    if (!drafts.length) quietPlay();

    for (const draft of drafts) {
      const t = elapsed / speed;
      elapsed += draft.duration;
      actions.push({
        ...draft, id: `a${actions.length + 1}`, minute, t, duration: draft.duration / speed,
        ...(draft.windupMs !== undefined && { windupMs: draft.windupMs / speed }),
      });
    }
    drafts.length = 0;
  }

  const durationMs = elapsed / speed;
  if (!Number.isFinite(durationMs) || durationMs <= 0) throw new RangeError("Oynatma süresi geçersiz.");
  return { matchId, home: teams.home, away: teams.away, players: [...players], actions, durationMs, speed };
}

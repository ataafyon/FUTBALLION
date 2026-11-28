import { createRng } from "@futballion/engine";
import type { MatchResult } from "@futballion/shared";
import type { ActionKind, MatchScript, PitchPoint, ScriptAction, ScriptPlayer, Side, TeamInfo } from "../types";

type Draft = Omit<ScriptAction, "id" | "t" | "minute">;
type Teams = Record<Side, TeamInfo>;
type BuildOptions = { speed?: number; matchId?: string };

const CENTER = { x: 52.5, y: 34 };
const opponent = (side: Side): Side => side === "home" ? "away" : "home";
const pitch = (side: Side, x: number, y: number): PitchPoint =>
  side === "home" ? { x, y } : { x: 105 - x, y: 68 - y };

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
  const durationMs = 90 * 60_000 / speed;
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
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
    duration: number,
    actor?: ScriptPlayer,
    target?: ScriptPlayer,
    to?: PitchPoint,
    height = 0,
  ) {
    if (kind === "goal" && side) score = { ...score, [side]: score[side] + 1 };
    drafts.push({
      kind, side, commentary, duration, score,
      ...(actor && { actor: actor.id }),
      ...(target && { target: target.id }),
      ...(to && { ball: { from: position, to, height } }),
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
    if (holder?.side !== side) {
      emit("interception", side, "Araya girdi, topu aldı.", 3, player, holder, to);
    } else if (player && player !== holder) {
      emit("pass", side, "Pasını verdi.", 5, holder, player, to);
    } else {
      emit("dribble", side, "Topla ilerliyor.", 7, holder, undefined, to);
    }
    holder = player;
  }

  function attack(side: Side, scorer: ScriptPlayer | undefined, goal: boolean) {
    const setup = pick(side, scorer) ?? scorer;
    giveBall(setup, side, pitch(side, 65, 20 + rng() * 28));
    if (!goal && rng() < 0.25) {
      const flag = pitch(side, 105, rng() < 0.5 ? 0 : 68);
      emit("tackle", opponent(side), "Savunma topu kornere gönderdi.", 3, pick(opponent(side)), holder, flag);
      emit("corner", side, "Korner kullanıldı.", 4, setup, scorer, pitch(side, 94, 34), 4);
      emit("header", side, "Kafa vuruşu!", 3, scorer, undefined, pitch(side, 105, 42), 1.5);
      emit("miss", side, "Top auta çıktı.", 3, scorer);
      holder = undefined;
      return;
    }

    giveBall(pick(side, setup, scorer) ?? setup, side, pitch(side, 78, 24 + rng() * 20));
    giveBall(scorer, side, pitch(side, 90, 28 + rng() * 12));
    const keeper = active[opponent(side)].find((player) => player.role === "GK");
    const saved = !goal && keeper !== undefined && rng() < 0.5;
    emit("shot", side, "Şutunu çekti!", 3, scorer, undefined, pitch(side, goal || saved ? 103 : 105, goal || saved ? 34 : 43), 1);
    if (goal) {
      emit("goal", side, "Gol! Top ağlarda.", 2, scorer, undefined, pitch(side, 105.5, 34));
      emit("celebration", side, "Gol sevinci başladı.", 5, scorer);
      kickoff(opponent(side));
    } else if (saved) {
      emit("save", opponent(side), "Kaleci topu kurtardı.", 3, keeper);
      holder = keeper;
    } else {
      emit("miss", side, "Top auta çıktı.", 3, scorer);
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

  const events = [...result.events].sort((a, b) => a.minute - b.minute);
  const lastMinute = Math.max(90, events.at(-1)?.minute ?? 90);
  let eventIndex = 0;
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
          attack(side, actor, event.type === "goal");
          if (!holder) restartAfterMiss(opponent(side));
          break;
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
      }
    }

    // Her dakikanın kalan kısmını topu dolaştırarak doldur.
    let weight = drafts.reduce((sum, draft) => sum + draft.duration, 0);
    while (weight < 53) {
      const currentSide = holder?.side ?? (rng() < 0.5 ? "home" : "away");
      const other = opponent(currentSide);
      const interceptor = holder && rng() < 0.2 ? pick(other) : undefined;
      const receiver = interceptor ?? (holder && rng() < 0.3 ? holder : pick(currentSide, holder) ?? holder);
      const reach = receiver && receiver === holder ? 7 : 23;
      const point = {
        x: Math.min(102, Math.max(3, position.x + (rng() * 2 - 1) * reach)),
        y: Math.min(65, Math.max(3, position.y + (rng() * 2 - 1) * reach)),
      };
      giveBall(receiver, receiver?.side ?? currentSide, point);
      weight += drafts.at(-1)!.duration;
    }

    if (minute === 45) emit("half_time", null, "İlk yarı sona erdi.", 4);
    if (minute === lastMinute) emit("full_time", null, "Maç sona erdi.", 4);

    // Aynı dakikadaki olay sırası korunur. Eylemler dakikayı boşluksuz paylaşır.
    const total = drafts.reduce((sum, draft) => sum + draft.duration, 0);
    let elapsed = 0;
    for (const draft of drafts) {
      const t = durationMs * ((minute - 1 + elapsed / total) / lastMinute);
      elapsed += draft.duration;
      const end = durationMs * ((minute - 1 + elapsed / total) / lastMinute);
      actions.push({ ...draft, id: `a${actions.length + 1}`, minute, t, duration: end - t });
    }
    drafts.length = 0;
  }

  return { matchId, home: teams.home, away: teams.away, players: [...players], actions, durationMs };
}

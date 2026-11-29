import type { MatchScript, PitchPoint, ScriptAction } from "@futballion/match-script";
import type { MatchResult, SetPieceType, Zone } from "@futballion/shared";
import { eventZone, zonePoint } from "../live-match/lib/zones";

const setPieceCommentary = {
  corner: "Korner kullanıldı.",
  free_kick: "Serbest vuruş kullanıldı.",
  penalty: "Penaltı vuruşu!",
};

export function placeAttacks(script: MatchScript, result: MatchResult): MatchScript {
  // Senaryo üreticisi her gol ve pozisyon için bir şut veya kafa vuruşu yazar.
  const attacks = result.events.filter((event) =>
    event.type === "goal" || event.type === "chance" || event.type === "penalty_missed",
  ).sort((a, b) => a.minute - b.minute);
  const destinations = new Map<number, PitchPoint>();
  const changes = new Map<number, Partial<ScriptAction>>();
  let eventIndex = 0;

  script.actions.forEach((action, index) => {
    if ((action.kind !== "shot" && action.kind !== "header") || !action.side || !action.ball) return;
    const event = attacks[eventIndex++];
    const zone = event && (eventZone(event) ?? (event.type === "penalty_missed" ? { band: 5, lane: 2 } as const : undefined));
    if (!zone || action.minute !== event.minute) return;

    const side = action.side;
    const strike = zonePoint(zone, side);
    const setPiece = event.type === "penalty_missed" ? "penalty" : event.setPiece;
    const restart = setPiece && result.events.find((candidate) =>
      candidate.type === setPiece && candidate.minute === event.minute && candidate.teamId === event.teamId);
    const restartZone = restart && eventZone(restart);
    for (let step = 3; step >= 1; step--) {
      const band = Math.max(Math.min(3, zone.band), zone.band - step + 1) as Zone["band"];
      destinations.set(index - step, zonePoint({ ...zone, band }, side));
    }

    if (restartZone && setPiece && setPiece !== "penalty") {
      const kind: SetPieceType = setPiece;
      const restartPoint = zonePoint(restartZone, side);
      destinations.set(index - 2, restartPoint);
      changes.set(index - 1, {
        kind, side, actor: script.players.find(({ id }) => id === restart?.playerId)?.id,
        target: action.actor, commentary: setPieceCommentary[kind],
      });
    }

    const penalty = setPiece === "penalty";
    changes.set(index, {
      ...(penalty && { kind: "penalty", commentary: setPieceCommentary.penalty }),
      ball: { ...action.ball, from: strike },
    });
    if (event.type === "penalty_missed") {
      changes.set(index + 1, {
        kind: "penalty_missed", side, actor: action.actor, commentary: "Penaltı gol olmadı.",
      });
    }
  });

  if (changes.size === 0) return script;
  return {
    ...script,
    actions: script.actions.map((original, index) => {
      const change = changes.get(index);
      const action = change ? { ...original, ...change } : original;
      const from = destinations.get(index - 1);
      const to = destinations.get(index);
      if (!action.ball || (!from && !to)) return action;
      return { ...action, ball: { ...action.ball, from: from ?? action.ball.from, to: to ?? action.ball.to } };
    }),
  };
}

import type { MatchScript, ScriptAction, Side } from "@futballion/match-script";
import { LIVE_TEMPLATES } from "./live-templates";
import { createRng } from "./rng";

/** Aynı sıra numarası için her çağrıda [0, 1) aralığında aynı değeri verir. */
type CommentaryRng = (actionIndex: number) => number;

export function createCommentaryRng(seed: number): CommentaryRng {
  return (actionIndex) => createRng(seed ^ Math.imul(actionIndex, 0x9e3779b9))();
}

type Score = ScriptAction["score"];

function leadFor(score: Score, side: Side): number {
  return side === "home" ? score.home - score.away : score.away - score.home;
}

function goalPhrases(
  action: ScriptAction,
  side: Side | null,
  before: Score,
  trailed: ReadonlySet<Side>,
  playerGoals: Map<string, number>,
): string[] {
  if (action.kind !== "goal") return [];
  const goals = action.actor ? (playerGoals.get(action.actor) ?? 0) + 1 : 0;
  if (action.actor) playerGoals.set(action.actor, goals);
  if (goals === 3) return ["Hat-trick!", "$ üçüncüyü attı!"];
  if (action.minute >= 90) return ["Son anda!", "Son dakika golü!", "$ son dakikada attı!"];
  if (!side) return [];

  const lead = leadFor(action.score, side);
  const previousLead = leadFor(before, side);
  if (lead > 0 && previousLead <= 0 && trailed.has(side)) {
    return ["Geri dönüş!", "$ geri dönüşü tamamladı!"];
  }
  if (lead > 0 && previousLead === 0) return ["Eşitlik bozuldu!", "$ üstünlüğü getirdi!"];
  if (lead === 0 && previousLead < 0) return ["Skor eşitlendi!", "$ beraberliği getirdi!"];
  return [];
}

function chooseLine(
  action: ScriptAction,
  script: MatchScript,
  player: string,
  target: string,
  side: Side | null,
  special: string[],
  previous: string,
  roll: number,
): string {
  // Saniyede yaklaşık üç kelime. Çok kısa hareketlere tek kelimelik çağrı.
  const budget = Math.max(1, Math.floor(action.duration * 3 / 1000));
  const score = `${action.score.home}-${action.score.away}`;
  const team = side ? script[side].name : `${script.home.name} - ${script.away.name}`;
  const scoreboard = action.kind === "goal" || action.kind === "half_time" || action.kind === "full_time";
  const details = [
    `${action.minute}. dakika. ${team} ${score}.`,
    scoreboard ? `${team} ${score}.` : undefined,
    scoreboard ? `${score}.` : undefined,
  ];

  // Ad ortada geçen veya ikinci oyuncu isteyen cümleler, o ad yoksa kullanılmaz.
  const usable = (phrase: string) => (player || !/.\$/u.test(phrase))
    && (target || !phrase.includes("%") || action.kind === "substitution");
  const candidates = (phrases: readonly string[]) => phrases.filter(usable).flatMap((phrase) => {
    const line = phrase
      .replace(/\$ /g, () => player ? `${player} ` : "")
      .replace(/%/g, () => target || "yedek oyuncu")
      .replace(/^./u, (letter) => player && phrase.startsWith("$") ? letter : letter.toLocaleUpperCase("tr"));
    return [...details.filter((detail) => detail !== undefined).map((detail) => `${line} ${detail}`), line]
      .filter((text) => text !== previous && text.trim().split(/\s+/u).length <= budget)
      .slice(0, 1);
  });
  const contextual = candidates(special);
  const options = contextual.length ? contextual : candidates(LIVE_TEMPLATES[action.kind]);
  return options[Math.floor(roll * options.length)] ?? options[0]!;
}

/** Cümleyi eylemin t anında göstermek ve okumak üzere üretir. */
export function commentaryFor(action: ScriptAction, script: MatchScript, rng: CommentaryRng): string {
  if (action.minute >= 91 && (action.kind === "extra_time" || action.kind.startsWith("shootout_"))) return action.commentary;
  if (action.kind === "full_time" && script.actions.some((item) => item.kind === "extra_time")) return action.commentary;
  const index = script.actions.findIndex(({ id }) => id === action.id);
  const preceding = index < 0
    ? script.actions.filter(({ t }) => t <= action.t)
    : script.actions.slice(0, index);
  const players = new Map(script.players.map((player) => [player.id, player]));
  const playerGoals = new Map<string, number>();
  const trailed = new Set<Side>();
  let before: Score = { home: 0, away: 0 };
  let line = "";

  for (const [position, current] of [...preceding, action].entries()) {
    const actor = current.actor ? players.get(current.actor) : undefined;
    const target = current.target ? players.get(current.target) : undefined;
    const side = current.side ?? actor?.side ?? null;
    const special = goalPhrases(current, side, before, trailed, playerGoals);
    line = chooseLine(current, script, actor?.name.trim() ?? "", target?.name.trim() ?? "", side, special, line, rng(position));
    before = current.score;
    for (const team of ["home", "away"] as const) {
      const lead = leadFor(before, team);
      if (lead < 0) trailed.add(team);
      if (lead > 0) trailed.delete(team);
    }
  }
  return line;
}

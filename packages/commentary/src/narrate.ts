import type { ActionKind, MatchScript, ScriptAction } from "@futballion/match-script";
import { LIVE_TEMPLATES } from "./live-templates";
import { createRng } from "./rng";

/** Aynı türde, son kaç şablon tekrar seçilmez. */
const RECENT_WINDOW = 3;

type Score = ScriptAction["score"];

function minuteLabel(minute: number): string {
  return minute > 90 ? `90+${minute - 90}'` : `${minute}'`;
}

function fill(template: string, player: string, target: string): string {
  return template.replace(/\$/g, player).replace(/%/g, target || "yedek oyuncu");
}

/**
 * Senaryodaki önemli anların spiker cümlelerini LIVE_TEMPLATES'ten, oyuncu adlarıyla yazar.
 * - Seed ile belirlenimli (aynı senaryo + seed → aynı cümleler).
 * - Aktör varsa adlı şablon seçilir; yoksa adsız şablon.
 * - Aynı türün son 3 şablonu tekrar seçilmez; art arda iki önemli anda aynı cümle olmaz.
 * - Gol: "GOOOL! 23' Yılmaz!" ve "Skor 2-1 oldu."
 * - Ad cümle başında, yalın hâlde kalır (Türkçe ek sorunu yok).
 * Sakin eylemler değişmez (spiker sessiz kalır).
 */
export function narrateScript<T extends MatchScript>(script: T, seed: number): T {
  const rng = createRng(seed ^ 0x6e617272);
  const names = new Map(script.players.map((player) => [player.id, player.name.trim()]));
  const recent = new Map<ActionKind, number[]>();
  let previous = "";
  let before: Score = { home: 0, away: 0 };

  const actions = script.actions.map((action) => {
    const scoreBefore = before;
    before = action.score;
    if (!action.highlight) return action;

    const player = action.actor ? names.get(action.actor) ?? "" : "";
    const target = action.target ? names.get(action.target) ?? "" : "";
    let line: string;

    if (action.kind === "goal") {
      const scorer = player ? ` ${player}!` : "";
      const changed = action.score.home !== scoreBefore.home || action.score.away !== scoreBefore.away;
      line = `GOOOL! ${minuteLabel(action.minute)}${scorer}`
        + (changed ? ` Skor ${action.score.home}-${action.score.away} oldu.` : "");
    } else {
      const templates = LIVE_TEMPLATES[action.kind];
      const named = templates.map((text, index) => ({ text, index }))
        .filter(({ text }) => text.includes("$") === Boolean(player));
      const pool = named.length ? named : templates.map((text, index) => ({ text, index }));
      const used = recent.get(action.kind) ?? [];
      const fresh = pool.filter(({ index, text }) => !used.includes(index) && fill(text, player, target) !== previous);
      const notPrevious = pool.filter(({ text }) => fill(text, player, target) !== previous);
      const options = fresh.length ? fresh : notPrevious.length ? notPrevious : pool;
      const choice = options[Math.floor(rng() * options.length)]!;
      recent.set(action.kind, [...used, choice.index].slice(-RECENT_WINDOW));
      line = fill(choice.text, player, target);
    }

    if (line === previous) line = `${line} ${minuteLabel(action.minute)}`;
    previous = line;
    return line === action.commentary ? action : { ...action, commentary: line };
  });

  return { ...script, actions };
}

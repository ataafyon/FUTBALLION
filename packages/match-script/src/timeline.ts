import type { MatchScript, ScriptAction } from "./types";

/** `ms` anında süren (yoksa en son başlamış) eylem. Spiker metni ve animasyon aynı eylemi kullanır. */
export function actionAt(script: MatchScript, ms: number): ScriptAction | undefined {
  let current: ScriptAction | undefined;
  for (const action of script.actions) {
    if (action.t > ms) break;
    current = action;
  }
  return current;
}

/** Sözleşme kontrolü: sıralı zaman, bilinen oyuncular, saha içi koordinatlar. Hata listesi döner. */
export function validateScript(script: MatchScript): string[] {
  const errors: string[] = [];
  const ids = new Set(script.players.map((p) => p.id));
  let last = -1;
  for (const a of script.actions) {
    if (a.t < last) errors.push(`${a.id}: zaman sırası bozuk`);
    last = a.t;
    if (a.duration <= 0) errors.push(`${a.id}: süre pozitif olmalı`);
    for (const who of [a.actor, a.target]) {
      if (who !== undefined && !ids.has(who)) errors.push(`${a.id}: bilinmeyen oyuncu ${who}`);
    }
    if (!a.commentary.trim()) errors.push(`${a.id}: spiker cümlesi boş`);
    for (const p of a.ball ? [a.ball.from, a.ball.to] : []) {
      if (p.x < -2 || p.x > 107 || p.y < -2 || p.y > 70) errors.push(`${a.id}: top saha dışında`);
    }
  }
  if (script.actions.length && script.durationMs < last) errors.push("durationMs son eylemden kısa");
  return errors;
}

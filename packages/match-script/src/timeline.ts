import type { MatchScript, ScriptAction } from "./types";

/** `ms` anında süren (yoksa en son başlamış) eylem. Spiker metni ve animasyon aynı eylemi kullanır. */
export function actionAt(script: MatchScript, ms: number): ScriptAction | undefined {
  const { actions } = script;
  let low = 0;
  let high = actions.length;
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    if (actions[mid]!.t > ms) high = mid;
    else low = mid + 1;
  }
  return actions[low - 1];
}

/**
 * `ms` anındaki maç saati. `minute` motorun dakikasıdır (1–90+; 1. dakika = 00:00–00:59),
 * `second` o dakikanın içindeki saniyedir (0–59).
 * - Önemli anlarda saniyeler gerçek hızda akar (oynatma çarpanı dahil).
 * - Sakin eylemler dakikanın kalan saniyelerini süreleriyle orantılı, kesintisiz doldurur;
 *   böylece sakin dakikalar 00'dan 59'a akar, saat donmaz, atlamaz ve geri gitmez.
 * - Önemli anlar bir dakikaya sığmıyorsa saniyeler orantılı yavaşlar (59'u geçmez).
 */
export function matchTimeAt(script: MatchScript, ms: number) {
  const action = actionAt(script, ms);
  if (!action) return { minute: 0, second: 0 };
  const { minute } = action;
  const block = script.actions.filter((item) => item.minute === minute);
  const nextStart = script.actions.find((item) => item.minute > minute)?.t ?? script.durationMs;
  const realSeconds = (duration: number) => duration * (script.speed ?? 1) / 1000;

  // Her eylemin bloktaki süresi (son eylem bir sonraki dakikaya kadar sürer).
  const spans = block.map((item, index) => ({
    item,
    span: Math.max(0, (block[index + 1]?.t ?? nextStart) - item.t),
  }));
  const highlightSeconds = spans.reduce((sum, { item, span }) => sum + (item.highlight ? realSeconds(span) : 0), 0);
  const calmMs = spans.reduce((sum, { item, span }) => sum + (item.highlight ? 0 : span), 0);
  const highlightScale = highlightSeconds > 59 ? 59 / highlightSeconds : 1;
  const calmBudget = Math.max(0, 60 - highlightSeconds * highlightScale);

  const now = Math.min(ms, script.durationMs);
  let seconds = 0;
  for (const { item, span } of spans) {
    const passed = Math.min(span, Math.max(0, now - item.t));
    seconds += item.highlight
      ? realSeconds(passed) * highlightScale
      : calmMs > 0 ? passed / calmMs * calmBudget : 0;
    if (now < item.t + span) break;
  }
  return { minute, second: Math.max(0, Math.min(59, Math.floor(seconds))) };
}

/** Topun bu eylemdeki uçuş oranı (0–1). Hazırlık (windup) boyunca 0'da bekler. */
export function ballProgress(action: ScriptAction, ms: number) {
  const windup = action.windupMs ?? 0;
  const flight = action.flightMs ?? (action.duration - windup);
  const elapsed = ms - action.t - windup;
  // Uçuş süresi kalmadıysa top hazırlık bitince hedefte: 0/0 NaN konum üretmesin.
  if (flight <= 0) return elapsed >= 0 ? 1 : 0;
  return Math.min(1, Math.max(0, elapsed / flight));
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
    if (a.highlight && !a.commentary.trim()) errors.push(`${a.id}: spiker cümlesi boş`);
    if (!a.highlight && a.commentary.trim()) errors.push(`${a.id}: sakin eylemde spiker cümlesi var`);
    for (const p of a.ball ? [a.ball.from, a.ball.to] : []) {
      if (p.x < -2 || p.x > 107 || p.y < -2 || p.y > 70) errors.push(`${a.id}: top saha dışında`);
    }
  }
  if (script.actions.length && script.durationMs < last) errors.push("durationMs son eylemden kısa");
  return errors;
}

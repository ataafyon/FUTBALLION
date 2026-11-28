// Maç sonucundan otomatik Türkçe haber başlığı ve kısa metin. Aynı seed = aynı metin.
import type { MatchResult } from "@futballion/shared";
import { createRng } from "./rng";
import { buildNewsContext } from "./scenario";
import { HEADLINE_TEMPLATES, SUMMARY_TEMPLATES, type NewsTemplate } from "./templates";

/** Özet, başlıktan farklı bir şablon sırası kullansın diye seed'i karıştırır. */
const SUMMARY_SEED_SALT = 0x9e3779b9;

/** Ardışık seed'ler (1, 2, 3…) birbirine benzer şablon seçmesin diye seed'i karıştırır. */
function mixSeed(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function pick(templates: readonly NewsTemplate[], seed: number): NewsTemplate {
  const index = Math.floor(createRng(mixSeed(seed))() * templates.length);
  const template = templates[index] ?? templates[0];
  if (!template) throw new Error("Şablon listesi boş.");
  return template;
}

/**
 * Haber başlığı: "Poyraz Gücü deplasmanda fırtına gibi esti: 3-0!"
 * playerNames (oyuncu id → ad) verilirse hat-trick haberleri de üretilebilir.
 */
export function matchHeadline(
  result: MatchResult,
  homeName: string,
  awayName: string,
  seed: number,
  playerNames?: Readonly<Record<string, string>>,
): string {
  const ctx = buildNewsContext(result, homeName, awayName, playerNames);
  return pick(HEADLINE_TEMPLATES[ctx.scenario], seed)(ctx);
}

/** Başlığın altındaki 1–2 cümlelik kısa haber metni. */
export function matchSummary(
  result: MatchResult,
  homeName: string,
  awayName: string,
  seed: number,
  playerNames?: Readonly<Record<string, string>>,
): string {
  const ctx = buildNewsContext(result, homeName, awayName, playerNames);
  return pick(SUMMARY_TEMPLATES[ctx.scenario], (seed ^ SUMMARY_SEED_SALT) >>> 0)(ctx);
}

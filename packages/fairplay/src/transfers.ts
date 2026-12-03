import type { Player } from "@futballion/shared";
import { marketValue } from "@futballion/valuation";
import { byScore, DAY_MS, FAIRPLAY_RULES as rules, money, ratioText, score, type FairplayFlag, type Transfer } from "./rules";

type ValuedPlayer = Pick<Player, "id" | "age" | "attributes" | "position" | "contractYears">;

/** Oyuncu id → piyasa değeri. Değerler `@futballion/valuation` ile hesaplanır. */
export function valuationsFor(players: readonly ValuedPlayer[]): Map<string, number> {
  return new Map(players.map((player) => [player.id, marketValue(player)]));
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Para aktarma kalıplarını işaretler: çok pahalı/ucuz satış, tekrar eden ikili, hızlı geri satış. */
export function suspiciousTransfers(
  transfers: readonly Transfer[],
  valuations: ReadonlyMap<string, number>,
): FairplayFlag[] {
  const sorted = [...transfers].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id, "en"));
  const flags: FairplayFlag[] = [];

  for (const transfer of sorted) {
    const value = valuations.get(transfer.playerId);
    if (!value || value <= 0) continue;
    const ratio = transfer.price / value;
    const base = {
      clubIds: [transfer.sellerClubId, transfer.buyerClubId],
      transferIds: [transfer.id],
    };
    if (ratio >= rules.overpricedRatio) {
      flags.push({
        ...base,
        kind: "overpriced-sale",
        score: score(40 + (ratio - rules.overpricedRatio) * 20),
        message: `Oyuncu piyasa değerinin ${ratioText(ratio)} katına satıldı `
          + `(fiyat ${money(transfer.price)}, değer ${money(value)}). Alıcı satıcıya para aktarıyor olabilir.`,
      });
    } else if (ratio <= rules.underpricedRatio) {
      flags.push({
        ...base,
        kind: "underpriced-sale",
        score: score(40 + (rules.underpricedRatio - ratio) / rules.underpricedRatio * 60),
        message: `Oyuncu piyasa değerinin çok altına satıldı `
          + `(fiyat ${money(transfer.price)}, değer ${money(value)}). Satıcı oyuncuyu hediye ediyor olabilir.`,
      });
    }
  }

  // Aynı iki kulüp kısa sürede çok sık transfer yapıyor mu? (Yön fark etmez.)
  const pairs = new Map<string, Transfer[]>();
  for (const transfer of sorted) {
    const key = pairKey(transfer.sellerClubId, transfer.buyerClubId);
    pairs.set(key, [...(pairs.get(key) ?? []), transfer]);
  }
  for (const list of pairs.values()) {
    let best: Transfer[] = [];
    for (let start = 0; start < list.length; start++) {
      const windowEnd = Date.parse(list[start]!.at) + rules.repeatedPairDays * DAY_MS;
      const window = list.slice(start).filter((transfer) => Date.parse(transfer.at) <= windowEnd);
      if (window.length > best.length) best = window;
    }
    if (best.length < rules.repeatedPairCount) continue;
    const first = best[0]!;
    flags.push({
      kind: "repeated-pair",
      score: score(30 + (best.length - rules.repeatedPairCount) * 15),
      message: `Aynı iki kulüp ${rules.repeatedPairDays} gün içinde ${best.length} transfer yaptı.`,
      clubIds: [first.sellerClubId, first.buyerClubId].sort(),
      transferIds: best.map(({ id }) => id),
    });
  }

  // Oyuncu kısa sürede eski kulübüne geri satıldı mı? Aradaki fiyat farkı aktarılan paradır.
  for (const [index, sale] of sorted.entries()) {
    const deadline = Date.parse(sale.at) + rules.buybackDays * DAY_MS;
    const back = sorted.slice(index + 1).find((later) =>
      later.playerId === sale.playerId
      && later.sellerClubId === sale.buyerClubId
      && later.buyerClubId === sale.sellerClubId
      && Date.parse(later.at) <= deadline);
    if (!back) continue;
    const moved = Math.abs(back.price - sale.price);
    // Değeri 0 ya da bilinmeyen oyuncuda fiyatlardan yedek değer: 0'a bölme puanı NaN yapmasın.
    const value = valuations.get(sale.playerId) || Math.max(sale.price, back.price, 1);
    flags.push({
      kind: "quick-buyback",
      score: score(50 + moved / value * 25),
      message: `Oyuncu ${rules.buybackDays} gün içinde eski kulübüne geri satıldı; `
        + `iki kulüp arasında ${money(moved)} el değiştirdi.`,
      clubIds: [sale.sellerClubId, sale.buyerClubId],
      transferIds: [sale.id, back.id],
    });
  }

  return byScore(flags);
}

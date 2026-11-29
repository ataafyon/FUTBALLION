import { ratingFromAttributes, TACTIC_EFFECTS, type SimulationPlayer } from "@futballion/engine";
import type { Formation, Player, Position } from "@futballion/shared";

/**
 * Diziliş sırasına göre maç kadrosu. Uygun 11 farklı oyuncu yoksa hata verir.
 * Motor; kondisyonu (yorgunluk riski), yaşı (deneyim) ve özellikleri (duran top) insan kadrosundaki
 * gibi alır. Eksik kondisyon motorda 100 sayılırdı ve bot oyuncusu yorgunluk cezası almazdı.
 */
export function chooseLineup(players: readonly Player[], formation: Formation): SimulationPlayer[] {
  const available = new Map(players
    .filter((player) => !player.injury && player.suspensionMatches === 0 && player.condition >= 40)
    .map((player) => [player.id, player] as const));
  if (available.size < 11) {
    throw new Error("İlk 11 için en az 11 uygun oyuncu gerekli.");
  }

  const counts = TACTIC_EFFECTS.formation[formation];
  const slots: Position[] = ["GK"];
  for (const position of ["DF", "MF", "FW"] as const) {
    for (let index = 0; index < counts[position]; index++) slots.push(position);
  }

  const lineup = slots.map((position) => select(position, true));
  return lineup.map((player, index) => {
    if (player) return player;
    const replacement = select(slots[index]!, false);
    // Her seçim bir oyuncuyu çıkarır ve başta en az 11 uygun oyuncu vardır.
    return replacement!;
  });

  function select(position: Position, naturalOnly: boolean): SimulationPlayer | undefined {
    let best: Player | undefined;
    let bestRating = 0;
    for (const player of available.values()) {
      if (naturalOnly && player.position !== position) continue;
      const rating = ratingFromAttributes(position, player.attributes);
      // Saha oyuncusu varken yedek kaleciyi saha mevkisine kaydırma.
      const isReserveKeeper = position !== "GK" && player.position === "GK";
      const bestIsReserveKeeper = position !== "GK" && best?.position === "GK";
      if (best && (isReserveKeeper === bestIsReserveKeeper
        ? rating <= bestRating
        : isReserveKeeper)) continue;
      best = player;
      bestRating = rating;
    }
    if (!best) return undefined;
    available.delete(best.id);
    return {
      id: best.id,
      name: `${best.firstName} ${best.lastName}`,
      position,
      rating: bestRating,
      condition: best.condition,
      age: best.age,
      attributes: best.attributes,
    };
  }
}

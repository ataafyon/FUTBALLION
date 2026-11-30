// Sunucu ayarı yokken (demo sezon) aynı raporu tarayıcıdaki sezondan üretir.
// Sunucudaki kuralla aynı: `season.tactics` (botların kaydedilmiş taktikleri) KULLANILMAZ;
// yalnızca sonuçlar, adlar ve ceza sayıları okunur.
import type { LocalSeason } from "../../season/lib/types";
import { buildScoutingReport, nextOpponentId, type ScoutingReport } from "./report";

export function demoScoutingReport(season: Pick<LocalSeason, "clubs" | "fixtures" | "players">): ScoutingReport | null {
  const user = season.clubs.find((c) => c.isUser);
  if (!user) return null;
  const opponentId = nextOpponentId(season.fixtures, user.id);
  if (!opponentId) return null;

  const players = season.players[opponentId] ?? [];
  const playerNames: Record<string, string> = {};
  for (const list of Object.values(season.players)) {
    for (const p of list) playerNames[p.id] = `${p.firstName} ${p.lastName}`;
  }

  return buildScoutingReport({
    opponentId,
    fixtures: season.fixtures,
    clubs: season.clubs,
    playerNames,
    suspended: players
      .filter((p) => p.suspensionMatches > 0)
      .map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, matches: p.suspensionMatches })),
  });
}

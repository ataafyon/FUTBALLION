// Sunucu ayarı yokken (demo sezon) aynı raporu tarayıcıdaki sezondan üretir.
// Sunucudaki kuralla aynı: `season.tactics` (botların kaydedilmiş taktikleri) KULLANILMAZ;
// yalnızca sonuçlar, adlar ve ceza sayıları okunur.
import { playerNameMap } from "../../news-feed/lib/feed";
import type { LocalSeason } from "../../season/lib/types";
import { buildScoutingReport, nextOpponentId, type ScoutingReport } from "./report";

export function demoScoutingReport(season: Pick<LocalSeason, "clubs" | "fixtures" | "players">): ScoutingReport | null {
  const user = season.clubs.find((c) => c.isUser);
  if (!user) return null;
  const opponentId = nextOpponentId(season.fixtures, user.id);
  if (!opponentId) return null;

  const players = season.players[opponentId] ?? [];

  return buildScoutingReport({
    opponentId,
    fixtures: season.fixtures,
    clubs: season.clubs,
    playerNames: playerNameMap(season),
    suspended: players
      .filter((p) => p.suspensionMatches > 0)
      .map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, matches: p.suspensionMatches })),
  });
}

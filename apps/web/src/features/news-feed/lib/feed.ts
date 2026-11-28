// Haber akışı: oynanmış maçlardan haber kartları (saf, testli).
import { matchHeadline, matchSummary } from "@futballion/news";
import type { Fixture } from "@futballion/shared";
import type { LocalSeason, SeasonClub } from "@/features/season/lib/types";

export interface NewsItem {
  fixture: Fixture;
  round: number;
  home: SeasonClub;
  away: SeasonClub;
  homeGoals: number;
  awayGoals: number;
  headline: string;
  summary: string;
  /** Kullanıcının kulübünün maçı mı? */
  isUser: boolean;
}

/** Oyuncu id → "Ad Soyad" (hat-trick haberleri için). */
export function playerNameMap(season: Pick<LocalSeason, "players">): Record<string, string> {
  const names: Record<string, string> = {};
  for (const players of Object.values(season.players)) {
    for (const p of players) names[p.id] = `${p.firstName} ${p.lastName}`;
  }
  return names;
}

/**
 * En yeni hafta en üstte; aynı haftada kullanıcının maçı önce.
 * onlyMine = true ise sadece kullanıcının maçları.
 */
export function buildNewsFeed(season: LocalSeason, onlyMine = false): NewsItem[] {
  const clubs = new Map(season.clubs.map((c) => [c.id, c]));
  const names = playerNameMap(season);
  const items: NewsItem[] = [];

  for (const fixture of season.fixtures) {
    const result = fixture.result;
    const home = clubs.get(fixture.homeClubId);
    const away = clubs.get(fixture.awayClubId);
    if (!result || !home || !away) continue;
    const isUser = home.isUser || away.isUser;
    if (onlyMine && !isUser) continue;
    items.push({
      fixture,
      round: fixture.round,
      home,
      away,
      homeGoals: result.homeGoals,
      awayGoals: result.awayGoals,
      headline: matchHeadline(result, home.name, away.name, fixture.seed, names),
      summary: matchSummary(result, home.name, away.name, fixture.seed, names),
      isUser,
    });
  }

  return items.sort((a, b) => b.round - a.round || Number(b.isUser) - Number(a.isUser));
}

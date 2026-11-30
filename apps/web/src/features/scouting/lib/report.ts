// Rakip raporu (GEL-11, #314): sıradaki rakibin son 5 maçı, dizilişleri, golcüleri ve cezalıları.
// Saf ve testli. Adil oyun: yalnızca herkese açık bilgiden hesaplanır.
// - Maçlar: sadece sonucu görünen (oynanmış ve yayını bitmiş) maçlar. Sunucuda `member_fixtures`
//   görünümü sonucu yayın penceresi bitene kadar gizler; burada da sonucu olmayan maç sayılmaz.
// - Diziliş: maç sonucundaki `lineups` alanından (o maçta sahaya çıkan diziliş).
// - Rakibin kaydedilmiş bir sonraki taktiği, ilk 11'i, talimatları, antrenmanı ve kondisyonu ASLA kullanılmaz.
import type { Crest, Fixture, Formation, MatchResult } from "@futballion/shared";

export const RECENT_MATCHES = 5;
export const TOP_SCORERS = 3;

export type Outcome = "G" | "B" | "M";

export interface ScoutingClub {
  id: string;
  name: string;
  shortName: string;
  crest: Crest;
}

export interface SuspendedPlayer {
  id: string;
  name: string;
  /** Kaç maç daha oynayamaz. */
  matches: number;
}

export interface RecentMatch {
  fixtureId: string;
  round: number;
  kickoffAt: string;
  /** Rakip bu maçta ev sahibi miydi? */
  home: boolean;
  /** Rakibin o maçtaki rakibi. */
  against: ScoutingClub | undefined;
  goalsFor: number;
  goalsAgainst: number;
  outcome: Outcome;
  /** O maçta oynadığı diziliş; sonuçta yoksa null. */
  formation: Formation | null;
}

export interface FormationCount {
  formation: Formation;
  count: number;
}

export interface Scorer {
  playerId: string;
  name: string;
  goals: number;
}

export interface ScoutingReport {
  opponent: ScoutingClub;
  /** Son 5 bitmiş maç, tarih sırasıyla (eskiden yeniye). */
  recent: RecentMatch[];
  /** Son 5 maçtaki dizilişler, sıklığa göre. */
  formations: FormationCount[];
  /** Sezonun en golcü 3 oyuncusu (bitmiş maçlardan). */
  topScorers: Scorer[];
  /** Kart cezası yüzünden bir sonraki maçta oynayamayacaklar. */
  suspended: SuspendedPlayer[];
}

type Finished = Fixture & { result: MatchResult };

const isFinished = (f: Fixture): f is Finished => f.result !== null;
const byDate = (a: Fixture, b: Fixture) => a.kickoffAt.localeCompare(b.kickoffAt) || a.round - b.round || a.id.localeCompare(b.id);
const plays = (f: Fixture, clubId: string) => f.homeClubId === clubId || f.awayClubId === clubId;

/** Kulübün bitmiş maçları, tarih sırasıyla. */
export function finishedMatches(fixtures: readonly Fixture[], clubId: string): Finished[] {
  return fixtures.filter((f): f is Finished => isFinished(f) && plays(f, clubId)).sort(byDate);
}

/** Maç sonucundan kulübün o maçta oynadığı diziliş. */
export function formationIn(fixture: Finished, clubId: string): Formation | null {
  const side = fixture.homeClubId === clubId ? "home" : "away";
  return fixture.result.lineups?.[side]?.formation ?? null;
}

/**
 * Diziliş sıklığı: yalnızca bitmiş maçlar sayılır (sonucu olmayan maç yok sayılır).
 * Sıklığa göre azalan, eşitlikte en son oynanan önce.
 */
export function formationFrequency(fixtures: readonly Fixture[], clubId: string): FormationCount[] {
  const counts = new Map<Formation, { count: number; last: number }>();
  finishedMatches(fixtures, clubId).forEach((f, index) => {
    const formation = formationIn(f, clubId);
    if (!formation) return;
    const entry = counts.get(formation) ?? { count: 0, last: -1 };
    counts.set(formation, { count: entry.count + 1, last: index });
  });
  return [...counts.entries()]
    .sort(([, a], [, b]) => b.count - a.count || b.last - a.last)
    .map(([formation, { count }]) => ({ formation, count }));
}

/** Sıradaki rakip: kullanıcının sonucu henüz görünmeyen en erken maçındaki diğer kulüp. */
export function nextOpponentId(fixtures: readonly Fixture[], userClubId: string): string | null {
  const next = fixtures.filter((f) => !isFinished(f) && plays(f, userClubId)).sort(byDate)[0];
  if (!next) return null;
  return next.homeClubId === userClubId ? next.awayClubId : next.homeClubId;
}

function outcomeOf(goalsFor: number, goalsAgainst: number): Outcome {
  return goalsFor > goalsAgainst ? "G" : goalsFor === goalsAgainst ? "B" : "M";
}

/** Bitmiş maçlardaki goller; kendi kalesine gol (rakip takım adına yazılan) sayılmaz. */
export function topScorersOf(
  fixtures: readonly Fixture[],
  clubId: string,
  nameOf: (playerId: string, result: MatchResult) => string | undefined,
  limit = TOP_SCORERS,
): Scorer[] {
  const goals = new Map<string, Scorer>();
  for (const f of finishedMatches(fixtures, clubId)) {
    const teamId = f.homeClubId === clubId ? f.result.homeTeamId : f.result.awayTeamId;
    for (const e of f.result.events) {
      if (e.type !== "goal" || e.teamId !== teamId || !e.playerId) continue;
      const row = goals.get(e.playerId) ?? { playerId: e.playerId, name: nameOf(e.playerId, f.result) ?? "Bilinmeyen oyuncu", goals: 0 };
      row.goals++;
      goals.set(e.playerId, row);
    }
  }
  return [...goals.values()]
    .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, "tr"))
    .slice(0, limit);
}

export function buildScoutingReport(input: {
  opponentId: string;
  fixtures: readonly Fixture[];
  clubs: readonly ScoutingClub[];
  suspended?: readonly SuspendedPlayer[];
  /** Maç sonucunda ad yoksa kullanılacak yedek (ör. demo sezondaki oyuncu listesi). */
  playerNames?: Readonly<Record<string, string>>;
}): ScoutingReport | null {
  const clubs = new Map(input.clubs.map((c) => [c.id, c]));
  const opponent = clubs.get(input.opponentId);
  if (!opponent) return null;

  const finished = finishedMatches(input.fixtures, opponent.id);
  const last = finished.slice(-RECENT_MATCHES);
  const recent: RecentMatch[] = last.map((f) => {
    const home = f.homeClubId === opponent.id;
    const goalsFor = home ? f.result.homeGoals : f.result.awayGoals;
    const goalsAgainst = home ? f.result.awayGoals : f.result.homeGoals;
    return {
      fixtureId: f.id,
      round: f.round,
      kickoffAt: f.kickoffAt,
      home,
      against: clubs.get(home ? f.awayClubId : f.homeClubId),
      goalsFor,
      goalsAgainst,
      outcome: outcomeOf(goalsFor, goalsAgainst),
      formation: formationIn(f, opponent.id),
    };
  });

  return {
    opponent,
    recent,
    formations: formationFrequency(last, opponent.id),
    topScorers: topScorersOf(input.fixtures, opponent.id, (id, result) => result.playerNames?.[id] ?? input.playerNames?.[id]),
    suspended: [...(input.suspended ?? [])].filter((p) => p.matches > 0).sort((a, b) => a.name.localeCompare(b.name, "tr")),
  };
}

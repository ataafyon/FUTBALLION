// Basit, çalışan demo sezonu. #25 (A2-01) bunu packages/matchday'e taşıyıp geliştirecek
// (taktik, kondisyon, sakatlık). Dışa açık fonksiyonların imzası korunmalı.

import { ratingFromAttributes, simulateMatchWithTactics } from "@futballion/engine";
import { generateFixtures } from "@futballion/league";
import {
  CLUBS_PER_LEAGUE,
  ROUNDS_PER_SEASON,
  type MatchPlayer,
  type Player,
  type Position,
  type Team,
} from "@futballion/shared";
import { generateWorldBots } from "@futballion/worldgen";
import type { LocalSeason, SeasonClub } from "./types";

/** Kullanıcının kulübü (kurulum sihirbazından). */
export interface UserClubInput {
  id: string;
  name: string;
  shortName: string;
  crest: SeasonClub["crest"];
  players: Player[];
}

const LINEUP_SHAPE: Record<Position, number> = { GK: 1, DF: 4, MF: 4, FW: 2 };

function toMatchPlayer(p: Player): MatchPlayer {
  return { id: p.id, name: `${p.firstName} ${p.lastName}`, position: p.position, rating: ratingFromAttributes(p.position, p.attributes) };
}

/** 4-4-2 için en güçlü 11; bir mevkide yetmezse kalan en güçlülerle tamamlar. */
export function pickLineup(players: Player[]): MatchPlayer[] {
  const available = players
    .filter((p) => !p.injury && p.suspensionMatches === 0)
    .map(toMatchPlayer)
    .sort((a, b) => b.rating - a.rating);
  const chosen: MatchPlayer[] = [];
  for (const [position, count] of Object.entries(LINEUP_SHAPE) as [Position, number][]) {
    chosen.push(...available.filter((p) => p.position === position && !chosen.includes(p)).slice(0, count));
  }
  for (const p of available) {
    if (chosen.length >= 11) break;
    if (!chosen.includes(p)) chosen.push(p);
  }
  return chosen.slice(0, 11);
}

export function createDemoSeason(user: UserClubInput, seed: number, startDate: string): LocalSeason {
  const leagueId = "demo-league";
  const bots = generateWorldBots({
    worldId: "demo-world",
    leagueIds: ["demo-l1", "demo-l2", "demo-l3"],
    seed,
    startingBudget: 0,
  });
  // Kullanıcı + 15 bot kulüp = 16 (3. Lig'den başlar).
  const botClubs = bots.clubs.filter((c) => c.leagueId === "demo-l3").slice(0, CLUBS_PER_LEAGUE - 1);

  const clubs: SeasonClub[] = [
    { id: user.id, name: user.name, shortName: user.shortName, crest: user.crest, isUser: true },
    ...botClubs.map((c) => ({ id: c.id, name: c.name, shortName: c.shortName, crest: c.crest, isUser: false })),
  ];
  const players: Record<string, Player[]> = { [user.id]: user.players };
  for (const c of botClubs) players[c.id] = bots.players.filter((p) => p.clubId === c.id);

  const fixtures = generateFixtures({ clubIds: clubs.map((c) => c.id), leagueId, season: 1, startDate, seed });
  return { version: 1, seed, season: 1, leagueId, clubs, players, fixtures, nextRound: 1 };
}

/** Sıradaki haftayı oynatır; yeni bir sezon nesnesi döner (girdi değişmez). */
export function playNextRound(season: LocalSeason): LocalSeason {
  if (season.nextRound > ROUNDS_PER_SEASON) return season;
  const round = season.nextRound;
  const team = (clubId: string): Team => ({
    id: clubId,
    name: season.clubs.find((c) => c.id === clubId)?.name ?? clubId,
    lineup: pickLineup(season.players[clubId] ?? []),
  });
  const fixtures = season.fixtures.map((f) =>
    f.round === round && !f.result
      ? { ...f, result: simulateMatchWithTactics({ team: team(f.homeClubId) }, { team: team(f.awayClubId) }, f.seed) }
      : f,
  );
  return { ...season, fixtures, nextRound: round + 1 };
}

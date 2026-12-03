import { createRng } from "@futballion/engine";
import { conditionRecoveryBonus, injuryRecoveryMultiplier, type FacilitiesState } from "@futballion/facilities";
import { updateMoraleAfterMatch, type MatchMoraleContext } from "@futballion/morale";
import { ATTRIBUTE_GROUPS, FACILITY_MIN_LEVEL, type AttributeGroup, type MatchEvent, type MatchResult } from "@futballion/shared";
import { applyTraining, type TrainingOptions } from "@futballion/training";
import { playRound, type LocalSeason } from "./index";
import { buildMatchTeam } from "./lineup";

export interface WeeklyCycleOptions {
  training?: Pick<TrainingOptions, "focus" | "intensity">;
  facilities?: Pick<FacilitiesState, "trainingGround" | "fitnessCenter" | "physioClinic">;
  seed: number;
}

const focuses = Object.keys(ATTRIBUTE_GROUPS) as AttributeGroup[];
const defaultTraining = { focus: "physical", intensity: "medium" } as const;

/**
 * Maçta dakika kaydı (playerMinutes) yoksa oyuncunun sahada kaldığı süreyi olaylardan çıkarır.
 * İlk 11: 0'dan çıkış dakikasına. Yedek: oyuna girdiği dakikadan çıkışına ya da 90'a.
 */
export function fallbackMinutes(playerId: string, started: boolean, events: readonly MatchEvent[]): number {
  const start = started ? 0 : events.find((event) => event.type === "substitution" && event.replacementId === playerId)?.minute;
  if (start === undefined) return 0;
  const exits = events.filter((event) => event.playerId === playerId && event.minute >= start &&
    (event.type === "substitution" || event.type === "red" || event.type === "injury"));
  const end = exits.length > 0 ? Math.min(...exits.map((event) => event.minute)) : 90;
  return Math.max(0, end - start);
}

export function applyWeeklyCycle(season: LocalSeason, { training = defaultTraining, facilities, seed }: WeeklyCycleOptions): LocalSeason {
  const played = playRound(season, season.nextRound, (id) => conditionRecoveryBonus(
    season.clubs.find((club) => club.id === id)?.isUser ? facilities?.fitnessCenter.level ?? FACILITY_MIN_LEVEL : FACILITY_MIN_LEVEL,
  ));
  if (played === season) return season;

  const rng = createRng(seed);
  const matches = new Map<string, MatchResult>();
  for (const fixture of played.fixtures) {
    if (fixture.round !== season.nextRound || !fixture.result) continue;
    matches.set(fixture.homeClubId, fixture.result);
    matches.set(fixture.awayClubId, fixture.result);
  }

  const players = { ...played.players };
  for (const club of season.clubs) {
    const squad = players[club.id];
    const match = matches.get(club.id);
    if (!squad || !match) continue;

    // Rebuild the kickoff lineup before injuries and suspensions change eligibility.
    const { team } = buildMatchTeam(club, season.players[club.id] ?? [], season.tactics?.[club.id]);
    const starters = new Set(team.lineup.map((player) => player.id));
    const events = match.events.filter((event) => event.teamId === club.id);
    const goalDifference = (match.homeGoals - match.awayGoals) * (match.homeTeamId === club.id ? 1 : -1);
    const teamResult: MatchMoraleContext["teamResult"] = goalDifference > 0 ? "win" : goalDifference < 0 ? "loss" : "draw";
    const clubTraining = club.isUser ? training : {
      focus: focuses[Math.floor(rng() * focuses.length)]!,
      intensity: "medium" as const,
    };
    const clubFacilities = club.isUser ? facilities : undefined;
    const trainingGroundLevel = clubFacilities?.trainingGround.level ?? FACILITY_MIN_LEVEL;
    const injuryMultiplier = injuryRecoveryMultiplier(clubFacilities?.physioClinic.level ?? FACILITY_MIN_LEVEL);

    players[club.id] = squad.map((player) => {
      const playerEvents = events.filter((event) => event.playerId === player.id);
      const departure = playerEvents.find((event) => event.type === "red" || event.type === "injury");
      const minutes = match.playerMinutes?.[player.id] ?? fallbackMinutes(player.id, starters.has(player.id), events);
      const goals = playerEvents.filter((event) => event.type === "goal").length;
      const morale = updateMoraleAfterMatch(player, { played: minutes > 0, minutes, teamResult, goals, captainLeadership: 0 });
      const { attributes, condition, injuryRisk } = applyTraining(player, {
        ...clubTraining, trainingGroundLevel, minutesPlayed: minutes, seed: Math.floor(rng() * 0x100000000),
      });
      // GAME_DESIGN §10: klinik hem sakatlık süresini kısaltır hem de sakatlık riskini azaltır.
      const trainingInjury = rng() < injuryRisk * injuryMultiplier;
      let injury = player.injury;
      if (injury && departure?.type === "injury") {
        injury = { matchesRemaining: Math.max(1, Math.round(injury.matchesRemaining * injuryMultiplier)) };
      }
      if (!injury && trainingInjury) injury = { matchesRemaining: 1 };
      return { ...player, attributes, condition, injury, morale };
    });
  }
  return { ...played, players };
}

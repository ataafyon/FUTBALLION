import { STARTING_ATTRIBUTES } from "@futballion/shared";
import { generateBotClub } from "@futballion/worldgen";
import { describe, expect, it } from "vitest";
import { applyWeeklyCycle, buildMatchTeam, createLocalSeason, playRound } from "./index";

const { club: userClub, players: userPlayers } = generateBotClub({
  id: "user", worldId: "demo", leagueId: "demo", seed: 12, startingBudget: 0,
});
const season = createLocalSeason({
  userClub, seed: 42,
  userPlayers: userPlayers.map((player, index) => ({ ...player, age: index === 0 ? 17 : 34 })),
});

describe("haftalık sezon döngüsü", () => {
  it("30 haftada yaş etkisini uygular ve morali sınırlar", () => {
    let current = season;
    for (let week = 1; week <= 30; week++) current = applyWeeklyCycle(current, { seed: week });
    expect(current.nextRound).toBe(31);
    expect(current.players.user![0]!.attributes.pace).toBeGreaterThan(STARTING_ATTRIBUTES.pace);
    expect(current.players.user![1]!.attributes.pace).toBeGreaterThan(STARTING_ATTRIBUTES.pace);
    expect(current.players.user![1]!.attributes.pace).toBeLessThan(current.players.user![0]!.attributes.pace);
    for (const player of Object.values(current.players).flat()) {
      expect(player.morale).toBeGreaterThanOrEqual(0);
      expect(player.morale).toBeLessThanOrEqual(100);
    }
    expect(applyWeeklyCycle(current, { seed: 31 })).toBe(current);
  });

  it("aynı tohumla aynı sonucu ve yüksek yoğunlukta daha fazla sakatlık üretir", () => {
    const matchOnly = playRound(season, 1);
    const injuries = { low: 0, high: 0 };
    for (let seed = 1; seed <= 30; seed++) {
      for (const intensity of ["low", "high"] as const) {
        const next = applyWeeklyCycle(season, { seed, training: { intensity, focus: "physical" } });
        injuries[intensity] += next.players.user!.filter((player, index) =>
          player.injury && !matchOnly.players.user![index]!.injury,
        ).length;
      }
    }
    expect(injuries.high).toBeGreaterThan(injuries.low);
    expect(applyWeeklyCycle(season, { seed: 42 })).toEqual(applyWeeklyCycle(season, { seed: 42 }));
    expect(season.fixtures.every((fixture) => !fixture.result)).toBe(true);
  });

  it("klinik antrenman sakatlık riskini azaltır (GAME_DESIGN §10)", () => {
    const matchOnly = playRound(season, 1);
    const clinic = (level: number) => ({
      trainingGround: { level: 1, upgradeCompletesAt: null },
      fitnessCenter: { level: 1, upgradeCompletesAt: null },
      physioClinic: { level, upgradeCompletesAt: null },
    });
    const injuries = { 1: 0, 10: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      for (const level of [1, 10] as const) {
        const next = applyWeeklyCycle(season, {
          seed, training: { intensity: "high", focus: "physical" }, facilities: clinic(level),
        });
        injuries[level] += next.players.user!.filter((player, index) =>
          player.injury && !matchOnly.players.user![index]!.injury,
        ).length;
      }
    }
    expect(injuries[1]).toBeGreaterThan(0);
    expect(injuries[10]).toBeLessThan(injuries[1]);
  });

  it("klinik yeni maç sakatlığını kısaltır ve sahadan çıkış dakikası morale yansır", () => {
    let current = season;
    for (let week = 1; week <= 30; week++) {
      const base = applyWeeklyCycle(current, { seed: week });
      const fixture = base.fixtures.find((match) => match.round === week &&
        (match.homeClubId === userClub.id || match.awayClubId === userClub.id));
      const event = fixture?.result?.events.find((entry) =>
        entry.teamId === userClub.id && entry.type === "injury" && (entry.matchesOut ?? 0) >= 2,
      );
      if (event && fixture?.result) {
        const upgraded = applyWeeklyCycle(current, {
          seed: week,
          facilities: {
            trainingGround: { level: 1, upgradeCompletesAt: null },
            fitnessCenter: { level: 1, upgradeCompletesAt: null },
            physioClinic: { level: 10, upgradeCompletesAt: null },
          },
        });
        const before = current.players.user!.find((player) => player.id === event.playerId)!;
        const after = base.players.user!.find((player) => player.id === event.playerId)!;
        const recovered = upgraded.players.user!.find((player) => player.id === event.playerId)!;
        expect(recovered.injury!.matchesRemaining).toBeLessThan(after.injury!.matchesRemaining);
        const { homeGoals, awayGoals, homeTeamId, events } = fixture.result;
        const difference = (homeGoals - awayGoals) * (homeTeamId === userClub.id ? 1 : -1);
        const goals = events.filter((entry) => entry.type === "goal" && entry.playerId === before.id).length;
        const morale = before.morale + 3 * event.minute / 90 + goals * 2 + Math.sign(difference) * 2;
        expect(after.morale).toBe(Math.max(0, Math.min(100, Math.round(morale))));
        return;
      }
      current = base;
    }
    throw new Error("Sabit sezonda en az iki maçlık sakatlık bulunamadı.");
  });

  it("tesis seviyelerini kullanır ve morali maç gücüne yansıtır", () => {
    const kickoff = season.fixtures.find((fixture) => fixture.homeClubId === userClub.id || fixture.awayClubId === userClub.id)!.kickoffAt;
    const conditionUpdatedAt = new Date(Date.parse(kickoff) - 48 * 3_600_000).toISOString();
    const resting = { ...season, players: { ...season.players,
      user: season.players.user!.map((player) => ({ ...player, condition: 40, conditionUpdatedAt })),
    } };
    const base = applyWeeklyCycle(resting, { seed: 42 });
    const upgraded = applyWeeklyCycle(resting, {
      seed: 42,
      facilities: {
        trainingGround: { level: 10, upgradeCompletesAt: null },
        fitnessCenter: { level: 10, upgradeCompletesAt: null },
        physioClinic: { level: 10, upgradeCompletesAt: null },
      },
    });
    expect(upgraded.players.user![0]!.attributes.pace).toBeGreaterThan(base.players.user![0]!.attributes.pace);
    expect(upgraded.players.user!.some((player, index) => player.condition > base.players.user![index]!.condition)).toBe(true);

    const player = userPlayers[0]!;
    const rating = (morale: number) => buildMatchTeam(userClub, [{ ...player, morale }]).team.lineup[0]!.rating;
    expect(rating(100)).toBeGreaterThan(rating(50));
    expect(rating(0)).toBeLessThan(rating(50));
  });
});

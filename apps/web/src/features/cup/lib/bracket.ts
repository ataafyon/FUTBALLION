import type { MatchResult } from "@futballion/shared";

export const CUP_ROUNDS = ["Son 16", "Çeyrek final", "Yarı final", "Final"] as const;
export function cupLabel(round: number): string {
  const name: string | undefined = CUP_ROUNDS[round - 1];
  return name ? `Kupa · ${name}` : "Kupa";
}

type CupScore = Pick<MatchResult, "homeGoals" | "awayGoals" | "extraTime"> & {
  shootout?: Pick<NonNullable<MatchResult["shootout"]>, "home" | "away">;
};

export function formatCupScore(result: CupScore | null): string {
  if (!result) return "–";
  const { homeGoals, awayGoals, extraTime, shootout } = result;
  return [
    `${homeGoals}–${awayGoals}`,
    extraTime && "uzt.",
    shootout && `pen. ${shootout.home}–${shootout.away}`,
  ].filter(Boolean).join(" · ");
}

export function cupLoser(result: CupScore | null): "home" | "away" | null {
  if (!result) return null;
  const { homeGoals, awayGoals, shootout } = result;
  const difference = homeGoals - awayGoals || (shootout ? shootout.home - shootout.away : 0);
  return difference === 0 ? null : difference > 0 ? "away" : "home";
}

export function cupRoundDates(fixtures: readonly { kind?: string; round: number; kickoffAt: string }[]) {
  // #704 cup_kickoff: ilgili lig haftasının ilk maçından bir gün sonra.
  return [4, 11, 19, 27].map((week) => {
    const times = fixtures.filter(({ kind, round }) => kind === "league" && round === week)
      .map(({ kickoffAt }) => Date.parse(kickoffAt))
      .filter(Number.isFinite); // Bozuk saat Invalid Date üretip sayfayı çökertmesin.
    return times.length ? new Date(Math.min(...times) + 86_400_000).toISOString() : null;
  });
}

export function buildBracket<T extends { id: string; round: number; kickoffAt: string }>(
  fixtures: readonly T[], slots: ReadonlyMap<string, number>, dates: readonly (string | null)[],
) {
  return CUP_ROUNDS.map((name, index) => {
    const round = fixtures.filter((fixture) => fixture.round === index + 1);
    const bySlot = new Map(round.map((fixture) => [slots.get(fixture.id), fixture]));
    return {
      name,
      kickoffAt: round[0]?.kickoffAt ?? dates[index] ?? null,
      matches: Array.from({ length: 8 >> index }, (_, slot) => bySlot.get(slot) ?? null),
    };
  });
}

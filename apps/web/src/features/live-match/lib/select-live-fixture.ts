type Fixture = { id: string; kickoff_at: string };

/** Başlama saatine göre artan sıralı, sonucu olmayan maçlardan seçim yapar. */
export function selectLiveFixture(fixtures: readonly Fixture[], nowMs: number): Fixture | undefined {
  return fixtures.findLast((fixture) => Date.parse(fixture.kickoff_at) <= nowMs) ?? fixtures[0];
}

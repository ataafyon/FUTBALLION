type Kick = { playerName: string; team: string; scored: boolean; home: number; away: number };

export function ShootoutList({ kicks }: { kicks: readonly Kick[] }) {
  return (
    <section className="shrink-0 rounded-lg border border-brand-green bg-brand-deep p-3 text-brand-silver">
      <h2 className="font-display font-bold">Penaltı atışları</h2>
      <ol className="mt-1 max-h-36 overflow-auto text-sm">
        {kicks.map(({ playerName, team, scored, home, away }, index) => (
          <li key={index} className="flex items-center justify-between gap-2 py-1">
            <span>{index + 1}. {playerName} · {team} · {scored ? "Gol" : "Kaçtı"}</span>
            <strong className="shrink-0 tabular-nums">{home}–{away}</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

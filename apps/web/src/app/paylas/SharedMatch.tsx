import type { Metadata } from "next";
import { LiveMatch } from "../../features/live-match/LiveMatch";
import type { loadSharedMatch } from "./shared-match";

type Shared = NonNullable<Awaited<ReturnType<typeof loadSharedMatch>>>;

export function shareMetadata(match: Shared): Metadata {
  const score = `${match.home.name} ${match.homeGoals} – ${match.awayGoals} ${match.away.name}`;
  const title = match.goal ? `${match.goal.minute}′ ${match.goal.scorer} | ${score}` : score;
  const description = match.goal ? "Golün 15 saniyelik tekrarı." : "Maç skoru ve golcüler.";
  return { title, description, openGraph: { title, description } };
}

export function SharedMatch({ match }: { match: Shared }) {
  return <main className="mx-auto w-full max-w-5xl space-y-4 bg-brand-charcoal p-4 text-brand-silver">
    <section className="space-y-4 rounded-2xl bg-brand-deep p-5 text-center">
      <h1 className="font-display text-xl font-bold">{match.goal ? `${match.goal.minute}′ ${match.goal.scorer}` : "Maç özeti"}</h1>
      <p className="font-display text-2xl font-bold">
        {match.home.name} <span className="text-brand-lime">{match.homeGoals} – {match.awayGoals}</span> {match.away.name}
      </p>
      {match.goals.length ? <ol className="space-y-1">
        {match.goals.map((goal, index) => <li key={index}>
          {goal.minute}′ {goal.scorer} · {match[goal.side].name}
        </li>)}
      </ol> : <p>Gol olmadı.</p>}
    </section>
    {match.clip && <LiveMatch script={match.clip} clip />}
  </main>;
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { prepareMatchScript } from "@/features/live-match-data/script";
import { MatchReport } from "@/features/match-report/components/MatchReport";
import { playDemoMatch } from "@/features/match-report/lib/demo-match";
import { MatchViewer } from "@/features/match-viewer/MatchViewer";
import { pickLineup } from "@/features/season/lib/demo-season";
import { loadClub } from "@/features/team-builder/lib/storage";

function loadDemoMatch() {
  const club = loadClub();
  if (!club) return null;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
  const match = playDemoMatch(club, seed);
  const { homeClub, awayClub, result } = match;
  const team = ({ name, shortName, kits }: typeof homeClub | typeof awayClub) => ({
    name, shortName, primaryColor: kits.home.primary, secondaryColor: kits.home.secondary,
  });
  const players = [homeClub, awayClub].flatMap(({ id, players }) => pickLineup(players).map((player, index) => ({
    id: player.id, club_id: id, last_name: player.name, shirt_number: index + 1, position: player.position,
  })));
  const { script } = prepareMatchScript("kulup-demo", seed, result, { home: team(homeClub), away: team(awayClub) }, players);
  return { ...match, script };
}

export default function MatchPage() {
  const [match, setMatch] = useState<ReturnType<typeof loadDemoMatch>>();
  const [watching, setWatching] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMatch(loadDemoMatch()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  function replay() {
    setWatching(false);
    setMatch(loadDemoMatch());
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 text-brand-silver">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold italic sm:text-4xl">Maç raporu</h1>
          <p className="mt-1 text-sm">Bot kulübe karşı demo maçı</p>
        </div>
        {match && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setWatching(!watching)}
              className="rounded-lg border border-brand-green bg-brand-deep px-4 py-2 text-sm font-bold">
              {watching ? "Sonucu göster" : "İzle"}
            </button>
            <button type="button" onClick={replay}
              className="rounded-lg bg-brand-lime px-4 py-2 text-sm font-bold text-brand-charcoal">
              Tekrar oynat
            </button>
          </div>
        )}
      </header>

      {match === undefined && <p role="status">Maç hazırlanıyor…</p>}
      {match === null && (
        <section className="rounded-2xl border border-brand-green bg-brand-deep p-4">
          <p className="mb-4">Demo maçını oynamak için önce kulübünü kur.</p>
          <Link href="/kulup-kur" className="inline-block rounded-lg bg-brand-lime px-4 py-2 text-sm font-bold text-brand-charcoal">
            Kulüp kur
          </Link>
        </section>
      )}
      {match && (watching ? <MatchViewer script={match.script} autoPlay /> : <MatchReport {...match} />)}
    </div>
  );
}

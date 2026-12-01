import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveMatch } from "@/features/live-match/LiveMatch";
import { LiveMatch as WaitingMatch } from "@/features/live-match-data/LiveMatch";
import { loadLiveMatch } from "@/features/live-match-data/load-live-match";
import { MatchReport } from "@/features/match-report/components/MatchReport";

export default async function LiveMatchPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ rapor?: string | string[] }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const showReport = query.rapor === "1";
  const match = await loadLiveMatch(id, showReport);
  if (!match) notFound();

  const { report, ...live } = match;
  if (!showReport) {
    if (!live.hasResult || live.serverNowMs < live.kickoffMs) return <WaitingMatch key={id} {...live} />;
    return <LiveMatch key={id} script={live.script} startAt={live.kickoffMs} kickoffAt={live.kickoffMs} serverNow={live.serverNowMs} reportHref="?rapor=1" />;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 text-brand-silver">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-extrabold italic">Maç raporu</h1>
        <Link href={`/mac/${encodeURIComponent(id)}/canli`} className="rounded-lg border border-brand-green px-4 py-2">
          İzleme sayfasına dön
        </Link>
      </header>
      {report ? <MatchReport {...report} /> : <p>Maç raporu henüz hazır değil.</p>}
    </div>
  );
}

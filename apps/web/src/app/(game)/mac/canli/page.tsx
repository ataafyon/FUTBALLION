import { formatKickoffTr } from "@futballion/schedule";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RefreshAtOpening } from "../../../../features/live-match-data/RefreshAtOpening";
import { LIVE_MATCH_OPENING_MESSAGE } from "../../../../features/live-match-data/timing";
import { LiveMatch } from "../../../../features/live-match/LiveMatch";
import { sampleMatchScript } from "../sample-script";
import { loadLiveFixtureTarget } from "./load-live-fixture-target";

export const metadata = { title: "Canlı maç" };

export default async function LiveMatchPage() {
  const target = await loadLiveFixtureTarget();
  if (target.kind === "visitor") return <LiveMatch script={sampleMatchScript()} />;
  if (target.kind === "fixture") redirect(target.href);

  return (
    <div className="space-y-3 rounded-lg bg-brand-deep p-4 text-brand-silver">
      {target.kind === "upcoming" ? (
        <>
          <h1 className="font-display text-xl font-bold">
            Sıradaki maç: {target.opponent}, <time dateTime={target.kickoffAt}>{formatKickoffTr(target.kickoffAt)}</time>
          </h1>
          <p>{LIVE_MATCH_OPENING_MESSAGE}</p>
          <RefreshAtOpening delayMs={target.delayMs} />
        </>
      ) : <h1 className="font-display text-xl font-bold">Sıradaki maçın yok.</h1>}
      <Link href="/fikstur" className="inline-block text-brand-lime underline">
        Fikstüre git
      </Link>
    </div>
  );
}

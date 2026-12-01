import Link from "next/link";
import { redirect } from "next/navigation";
import { LiveMatch } from "../../../../features/live-match/LiveMatch";
import { sampleMatchScript } from "../sample-script";
import { loadLiveFixtureTarget } from "./load-live-fixture-target";

export default async function LiveMatchPage() {
  const target = await loadLiveFixtureTarget();
  if (target.kind === "visitor") return <LiveMatch script={sampleMatchScript()} />;
  if (target.kind === "fixture") redirect(`/mac/${encodeURIComponent(target.id)}/canli`);

  return (
    <div className="space-y-3 rounded-lg bg-brand-deep p-4 text-brand-silver">
      <h1 className="font-display text-xl font-bold">Sıradaki maçın yok.</h1>
      <Link href="/fikstur" className="inline-block text-brand-lime underline">
        Fikstüre git
      </Link>
    </div>
  );
}

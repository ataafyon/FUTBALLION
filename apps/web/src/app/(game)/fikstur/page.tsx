import { FixturesScreen } from "@/features/fixtures/FixturesScreen";
import { loadRemoteFixtures } from "@/features/fixtures/lib/load-remote-fixtures";
import { ScoutingPanel } from "@/features/scouting/ScoutingPanel";
import { loadScoutingReport } from "@/features/scouting/lib/load-scouting";

export const metadata = { title: "Fikstür" };

export default async function FixturesPage() {
  const [remoteSchedule, scouting] = await Promise.all([
    loadRemoteFixtures(),
    // Rapor yüklenemezse fikstür yine açılır; rapor sadece gizlenir.
    loadScoutingReport().catch(() => ({ report: null })),
  ]);
  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-3xl">
        <ScoutingPanel remote={scouting} />
      </div>
      <FixturesScreen remoteSchedule={remoteSchedule} />
    </div>
  );
}

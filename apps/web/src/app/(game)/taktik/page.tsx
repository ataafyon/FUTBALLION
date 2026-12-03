import { ScoutingPanel } from "@/features/scouting/ScoutingPanel";
import { loadScoutingReport } from "@/features/scouting/lib/load-scouting";
import { TacticsScreen } from "@/features/tactics/TacticsScreen";
import { loadRemoteTactics } from "@/features/tactics/lib/remote-session";

export const metadata = { title: "Taktik" };

export default async function TacticsPage() {
  const [remote, scouting] = await Promise.all([
    loadRemoteTactics().catch(() => undefined),
    // Rapor yüklenemezse taktik ekranı yine açılır; rapor sadece gizlenir.
    loadScoutingReport().catch(() => ({ report: null })),
  ]);

  if (remote === undefined) {
    return <p role="alert" className="text-brand-silver">Taktik yüklenemedi. Sayfayı yenileyip tekrar dene.</p>;
  }

  return (
    <div className="space-y-4">
      <ScoutingPanel remote={scouting} />
      <TacticsScreen remote={remote} />
    </div>
  );
}

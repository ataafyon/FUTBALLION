import { TacticsScreen } from "@/features/tactics/TacticsScreen";
import { loadRemoteTactics } from "@/features/tactics/lib/remote-session";

export default async function TacticsPage() {
  const remote = await loadRemoteTactics().catch(() => undefined);

  if (remote === undefined) {
    return <p role="alert" className="text-brand-silver">Taktik yüklenemedi. Sayfayı yenileyip tekrar dene.</p>;
  }

  return <TacticsScreen remote={remote} />;
}

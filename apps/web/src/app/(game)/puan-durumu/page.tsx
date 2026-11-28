import { DemoStandingsScreen } from "@/features/standings/DemoStandingsScreen";
import { StandingsScreen } from "@/features/standings/StandingsScreen";
import { loadRemoteStandings } from "@/features/standings/lib/remote-standings";

export default async function StandingsPage() {
  const standings = await loadRemoteStandings();
  return standings ? <StandingsScreen {...standings} /> : <DemoStandingsScreen />;
}

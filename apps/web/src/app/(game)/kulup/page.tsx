import { ClubDashboard } from "../../../features/club/components/ClubDashboard";
import { ClubScreen } from "../../../features/club/components/ClubScreen";
import { loadClubDashboard } from "../../../features/club/lib/load-club-dashboard";

export default async function ClubPage() {
  const dashboard = await loadClubDashboard();
  return dashboard ? <ClubDashboard {...dashboard} /> : <ClubScreen />;
}

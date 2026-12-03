import { ClubDashboard } from "../../../features/club/components/ClubDashboard";
import { ClubFinances } from "../../../features/club/components/ClubFinances";
import { ClubScreen } from "../../../features/club/components/ClubScreen";
import { loadClubDashboard } from "../../../features/club/lib/load-club-dashboard";

export default async function ClubPage() {
  const dashboard = await loadClubDashboard();
  if (!dashboard) return <ClubScreen />;

  const { budget, ledger, ...club } = dashboard;
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <ClubDashboard {...club} />
      <ClubFinances budget={budget} entries={ledger} />
    </div>
  );
}

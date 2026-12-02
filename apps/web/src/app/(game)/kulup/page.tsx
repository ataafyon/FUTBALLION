import { ClubOverview } from "../../../features/club/components/ClubOverview";
import { ClubScreen } from "../../../features/club/components/ClubScreen";
import { loadRemoteClub } from "../../../features/club/lib/load-remote-club";

export const metadata = { title: "Kulüp" };

export default async function ClubPage() {
  const remote = await loadRemoteClub();
  return remote ? <ClubOverview {...remote} /> : <ClubScreen />;
}

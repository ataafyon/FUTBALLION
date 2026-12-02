import { SquadScreen } from "@/features/squad/SquadScreen";
import { loadRemoteSquad } from "@/features/squad/lib/load-remote-squad";

export const metadata = { title: "Kadro" };

export default async function SquadPage() {
  const remoteClub = await loadRemoteSquad();
  return <SquadScreen remoteClub={remoteClub} />;
}

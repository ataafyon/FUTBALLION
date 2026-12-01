import { loadRemoteSquad } from "../squad/lib/load-remote-squad";
import { PlayerDetails } from "./PlayerDetails";

export async function PlayerScreen({ id }: { id: string }) {
  const club = await loadRemoteSquad();
  const remote = club ? club.players.find((player) => player.id === id) ?? null : undefined;
  return <PlayerDetails id={id} remote={remote} />;
}

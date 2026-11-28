import { PlayerScreen } from "@/features/player/PlayerScreen";

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlayerScreen key={id} id={id} />;
}

import { FriendlyScreen } from "@/features/friendlies/FriendlyScreen";
import { loadFriendlies } from "@/features/friendlies/lib/load-friendlies";

export default async function FriendliesPage() {
  return <FriendlyScreen state={await loadFriendlies()} />;
}

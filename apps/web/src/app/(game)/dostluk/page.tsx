import { FriendlyScreen } from "@/features/friendlies/FriendlyScreen";
import { loadFriendlies } from "@/features/friendlies/lib/load-friendlies";

export const metadata = { title: "Dostluk maçı" };

export default async function FriendliesPage() {
  return <FriendlyScreen state={await loadFriendlies()} />;
}

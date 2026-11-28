import { DEMO_SCRIPT } from "@futballion/match-script";
import { LiveMatch } from "@/features/live-match/LiveMatch";

export default function LiveMatchPage() {
  return <LiveMatch script={DEMO_SCRIPT} />;
}

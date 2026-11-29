import { LiveMatch } from "@/features/live-match/LiveMatch";
import { sampleMatchScript } from "../sample-script";

export default function LiveMatchPage() {
  return <LiveMatch script={sampleMatchScript()} />;
}

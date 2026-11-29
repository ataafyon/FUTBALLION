import { MatchViewer } from "@/features/match-viewer/MatchViewer";
import { sampleMatchScript } from "../sample-script";

export default function WatchMatchPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="sr-only">Demo maç izle</h1>
      <MatchViewer script={sampleMatchScript()} />
    </div>
  );
}

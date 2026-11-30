"use client";

// Sunucudan rapor geldiyse onu, sunucu ayarı yoksa demo sezondan üretileni gösterir.
import { useSeason } from "../season/useSeason";
import { ScoutingReportCard } from "./ScoutingReportCard";
import { demoScoutingReport } from "./lib/demo";
import type { ScoutingReport } from "./lib/report";

function DemoScouting() {
  const { season, loading } = useSeason();
  if (loading || !season) return null;
  const report = demoScoutingReport(season);
  return report ? <ScoutingReportCard report={report} /> : null;
}

/** remote: sunucu oturumu varsa { report } (sıradaki maç yoksa null), yoksa null → demo. */
export function ScoutingPanel({ remote }: { remote: { report: ScoutingReport | null } | null }) {
  if (remote) return remote.report ? <ScoutingReportCard report={remote.report} /> : null;
  return <DemoScouting />;
}

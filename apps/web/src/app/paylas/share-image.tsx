import { ImageResponse } from "next/og";
import type { loadSharedMatch } from "./shared-match";

export const imageSize = { width: 1200, height: 630 };

function kitColor(value: string) {
  return /^#[\da-f]{6}$/i.test(value) ? value : "#1f7a4e";
}

export function shareImage(match: Awaited<ReturnType<typeof loadSharedMatch>>) {
  if (!match) return new Response(null, { status: 404 });
  const goals = match.goal ? [match.goal] : match.goals.slice(0, 4);
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 24,
      background: "#0e0f14", color: "#c9d1d9", width: "100%", height: "100%", padding: 64 }}>
      <div style={{ display: "flex", color: "#a6ff4d", fontSize: 32 }}>FUTBALLION · {match.goal ? "Gol klibi" : "Maç özeti"}</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, background: "#0b3d2e", padding: 24 }}>
        <div style={{ display: "flex", flex: 1, borderTop: `10px solid ${kitColor(match.home.primaryColor)}`, fontSize: 38, paddingTop: 12 }}>{match.home.name}</div>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 800 }}>{match.homeGoals} – {match.awayGoals}</div>
        <div style={{ display: "flex", flex: 1, borderTop: `10px solid ${kitColor(match.away.primaryColor)}`, fontSize: 38, paddingTop: 12 }}>{match.away.name}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", fontSize: 28 }}>
        {goals.length ? goals.map((goal, index) => <div key={index} style={{ display: "flex" }}>{goal.minute}′ {goal.scorer}</div>) : "Gol olmadı."}
      </div>
    </div>, imageSize,
  );
}

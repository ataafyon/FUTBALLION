"use client";

import { useState } from "react";
import { simulateMatch } from "@futballion/engine";
import { AWAY_TEAM, HOME_TEAM } from "./sample-teams";

// Geçici demo: motoru tarayıcıda çalıştırır. Gerçek oyunda maçlar sunucuda oynanacak.
export function DemoMatch() {
  const [seed, setSeed] = useState(1);
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const players = new Map(
    [...HOME_TEAM.lineup, ...AWAY_TEAM.lineup].map((p) => [p.id, p.name]),
  );
  const goals = result.events.filter((e) => e.type === "goal");

  return (
    <section className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-6">
      <div className="flex items-center justify-between text-lg font-semibold">
        <span>{HOME_TEAM.name}</span>
        <span className="rounded-lg bg-emerald-500/20 px-3 py-1 font-mono text-2xl tabular-nums">
          {result.homeGoals} – {result.awayGoals}
        </span>
        <span>{AWAY_TEAM.name}</span>
      </div>

      <ul className="mt-4 space-y-1 text-sm text-white/70">
        {goals.length === 0 && <li>Gol yok.</li>}
        {goals.map((g, i) => (
          <li key={i} className={g.teamId === HOME_TEAM.id ? "text-left" : "text-right"}>
            ⚽ {g.minute}&apos; {g.playerId ? players.get(g.playerId) : ""}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => setSeed((s) => s + 1)}
        className="mt-6 w-full rounded-xl bg-emerald-500 py-3 font-semibold text-black transition hover:bg-emerald-400"
      >
        Yeni maç oynat
      </button>
      <p className="mt-2 text-center text-xs text-white/40">Maç no: {seed}</p>
    </section>
  );
}

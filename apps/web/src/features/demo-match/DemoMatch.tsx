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
    <section className="w-full max-w-md rounded-2xl border border-brand-green/50 bg-brand-deep/40 p-6 shadow-[0_0_40px_-15px_var(--color-brand-lime)] backdrop-blur">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 font-display text-sm font-bold italic text-white sm:gap-3 sm:text-lg">
        <span className="truncate">{HOME_TEAM.name}</span>
        <span className="whitespace-nowrap rounded-lg border border-brand-lime/40 bg-brand-charcoal px-2 py-1 font-mono text-xl sm:px-3 sm:text-2xl not-italic text-brand-lime tabular-nums">
          {result.homeGoals} – {result.awayGoals}
        </span>
        <span className="truncate text-right">{AWAY_TEAM.name}</span>
      </div>

      <ul className="mt-4 space-y-1 text-sm text-brand-silver/80">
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
        className="mt-6 w-full -skew-x-6 rounded-lg bg-brand-lime py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal shadow-[0_0_24px_-6px_var(--color-brand-lime)] transition hover:brightness-110"
      >
        Yeni maç oynat
      </button>
      <p className="mt-2 text-center text-xs text-brand-silver/50">Maç no: {seed}</p>
    </section>
  );
}

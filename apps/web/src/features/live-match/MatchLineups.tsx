import { FORMATION_SLOTS, ROLE_LABELS } from "@futballion/shared";
import { DEFAULT_FORMATION, type ZonedScript } from "../live-match-data/lineups";
import { lineupList } from "./lib/lineup-list";

export function MatchLineups({ homeName, awayName, script }: {
  homeName: string;
  awayName: string;
  script?: ZonedScript;
}) {
  return (
    <details className="relative z-30 rounded-lg border border-brand-green bg-brand-charcoal text-brand-silver">
      <summary className="cursor-pointer px-3 py-2 font-display font-bold">Dizilişler ve roller</summary>
      <div className="grid max-h-[45dvh] grid-cols-2 gap-3 overflow-auto border-t border-brand-green p-3 text-sm">
        {(["home", "away"] as const).map((side) => {
          const info = script?.lineups?.[side];
          const formation = info?.formation ?? DEFAULT_FORMATION;
          const { starters, substitutes } = script ? lineupList(script, side) : { starters: [], substitutes: [] };
          return (
            <section key={side} className="min-w-0 break-words">
              <h3 className="font-bold">{side === "home" ? homeName : awayName}</h3>
              <p className="mb-2">{formation}{info?.estimated !== false && " · Tahmini"}</p>
              <ul className="space-y-1">
                {starters.length ? starters.map((player) => (
                  <li key={player.id}>{player.number} {player.name} · {ROLE_LABELS[player.slotRole]}</li>
                )) : FORMATION_SLOTS[formation].map(({ role }, index) => (
                  <li key={index}>{ROLE_LABELS[role]}</li>
                ))}
              </ul>
              {substitutes.length > 0 && (
                <>
                  <p className="mb-1 mt-2 text-xs text-brand-silver/80">Oyuna girenler</p>
                  <ul className="space-y-1">
                    {substitutes.map(({ player, minute }) => (
                      <li key={player.id}>{player.number} {player.name} · {minute}′</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          );
        })}
      </div>
    </details>
  );
}

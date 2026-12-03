import { AchievementIcon } from "../../achievements-screen/icons";
import type { ClubTrophy } from "../lib/load-club-trophies";

export function ClubTrophies({ trophies }: { trophies: ClubTrophy[] }) {
  return (
    <section aria-labelledby="kupa-dolabi" className="rounded-2xl border border-brand-green bg-brand-deep p-4 text-brand-silver">
      <h2 id="kupa-dolabi" className="mb-3 font-display text-xl font-extrabold italic">Kupa dolabı</h2>
      {trophies.length === 0 ? (
        <p>Henüz kupa yok</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {trophies.map(({ id, season, tier }) => (
            <li key={id} className="flex items-center gap-2 rounded-lg bg-brand-charcoal p-3">
              <AchievementIcon name="trophy" className="size-6 shrink-0 text-brand-gold" />
              <span>{season}. Sezon · {tier}. Lig Kupası</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

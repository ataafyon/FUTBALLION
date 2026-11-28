"use client";

import Link from "next/link";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import { useSeason } from "@/features/season/useSeason";
import { buildTable, DEMO_TIER, formatGoalDifference, type FormResult, type Zone } from "./lib/table";

/**
 * Sıra numarasının ve satır kenarının rengi.
 * Düşme bölgesi: issue "kırmızı tonu" diyordu ama kırmızı marka paletinde yok; ekip kararıyla gümüş.
 */
const ZONE_STYLE: Record<Zone, { bar: string; badge: string; label: string }> = {
  champion: { bar: "bg-brand-gold", badge: "bg-brand-gold text-brand-charcoal", label: "Şampiyon" },
  promotion: { bar: "bg-brand-lime", badge: "bg-brand-lime text-brand-charcoal", label: "Üst lige çıkış" },
  relegation: { bar: "bg-brand-silver/50", badge: "border border-brand-silver/60 text-brand-silver", label: "Alt lige düşme" },
  none: { bar: "bg-transparent", badge: "text-brand-silver", label: "" },
};

const FORM_STYLE: Record<FormResult, { className: string; title: string }> = {
  G: { className: "bg-brand-lime text-brand-charcoal", title: "Galibiyet" },
  B: { className: "bg-brand-silver/25 text-brand-silver", title: "Beraberlik" },
  M: { className: "border border-brand-silver/40 text-brand-silver/70", title: "Mağlubiyet" },
};

const TIER_NAME = { 1: "1. Lig", 2: "2. Lig", 3: "3. Lig" } as const;

function FormBadges({ form }: { form: FormResult[] }) {
  if (form.length === 0) return <span className="text-brand-silver/50">–</span>;
  return (
    <span className="flex justify-end gap-1">
      {form.map((r, i) => (
        <span
          key={i}
          title={FORM_STYLE[r].title}
          className={`flex h-5 w-5 items-center justify-center rounded text-[0.625rem] font-bold ${FORM_STYLE[r].className}`}
        >
          {r}
        </span>
      ))}
    </span>
  );
}

export function StandingsScreen() {
  const { season, loading } = useSeason();

  if (loading) return null;

  if (!season) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-12 text-center">
        <h1 className="font-display text-3xl font-extrabold italic text-white">Puan Durumu</h1>
        <p className="mt-3 text-brand-silver">Ligin henüz başlamadı. Önce kulübünü kur.</p>
        <Link
          href="/kulup-kur"
          className="mt-6 inline-block -skew-x-6 rounded-lg bg-brand-lime px-8 py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal"
        >
          Kulübünü kur
        </Link>
      </section>
    );
  }

  const tier = DEMO_TIER;
  const clubsById = new Map(season.clubs.map((c) => [c.id, c]));
  const table = buildTable(season.clubs, season.fixtures, tier);
  const playedRounds = Math.min(season.nextRound - 1, 30);
  const zones = (["champion", "promotion", "relegation"] as const).filter((z) => table.some((r) => r.zone === z));

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold italic text-white">Puan Durumu</h1>
          <p className="text-sm text-brand-silver">
            {TIER_NAME[tier]} · Sezon {season.season} · {playedRounds === 0 ? "Henüz maç oynanmadı" : `${playedRounds}. hafta sonu`}
          </p>
        </div>      </header>

      <div className="overflow-hidden rounded-2xl border border-brand-green/50 bg-brand-deep/30">
        <table className="w-full table-fixed text-sm">
          <thead className="bg-brand-deep text-xs uppercase tracking-wide text-brand-silver/80">
            <tr>
              <th scope="col" className="w-11 py-2.5 pl-3 text-left">#</th>
              <th scope="col" className="py-2.5 text-left">Kulüp</th>
              <th scope="col" className="w-9 text-center" title="Oynanan">O</th>
              <th scope="col" className="hidden w-9 text-center sm:table-cell" title="Galibiyet">G</th>
              <th scope="col" className="hidden w-9 text-center sm:table-cell" title="Beraberlik">B</th>
              <th scope="col" className="hidden w-9 text-center sm:table-cell" title="Mağlubiyet">M</th>
              <th scope="col" className="hidden w-9 text-center md:table-cell" title="Atılan gol">A</th>
              <th scope="col" className="hidden w-9 text-center md:table-cell" title="Yenilen gol">Y</th>
              <th scope="col" className="w-11 text-center" title="Averaj">Av</th>
              <th scope="col" className="w-11 text-center" title="Puan">P</th>
              <th scope="col" className="hidden w-36 pr-3 text-right lg:table-cell">Son 5</th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => {
              const club = clubsById.get(row.clubId);
              const zone = ZONE_STYLE[row.zone];
              const isUser = club?.isUser ?? false;
              return (
                <tr
                  key={row.clubId}
                  aria-current={isUser ? "true" : undefined}
                  className={`border-t border-brand-green/25 ${isUser ? "bg-brand-green/30" : "hover:bg-brand-deep/60"}`}
                >
                  <td className="relative py-2 pl-3">
                    <span className={`absolute inset-y-0 left-0 w-1 ${zone.bar}`} aria-hidden />
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-bold ${zone.badge}`}
                      title={zone.label || undefined}
                    >
                      {row.position}
                    </span>
                  </td>
                  <td className="py-2">
                    <span className="flex min-w-0 items-center gap-2">
                      {club && <ClubCrest crest={club.crest} name={club.name} size={24} />}
                      <span className={`truncate ${isUser ? "font-bold text-brand-lime" : "text-white"}`}>
                        <span className="sm:hidden">{club?.shortName ?? row.clubId}</span>
                        <span className="hidden sm:inline">{club?.name ?? row.clubId}</span>
                      </span>
                    </span>
                  </td>
                  <td className="text-center font-mono text-brand-silver">{row.played}</td>
                  <td className="hidden text-center font-mono text-brand-silver sm:table-cell">{row.won}</td>
                  <td className="hidden text-center font-mono text-brand-silver sm:table-cell">{row.drawn}</td>
                  <td className="hidden text-center font-mono text-brand-silver sm:table-cell">{row.lost}</td>
                  <td className="hidden text-center font-mono text-brand-silver md:table-cell">{row.goalsFor}</td>
                  <td className="hidden text-center font-mono text-brand-silver md:table-cell">{row.goalsAgainst}</td>
                  <td className="text-center font-mono text-brand-silver">{formatGoalDifference(row.goalDifference)}</td>
                  <td className="text-center font-mono font-bold text-white">{row.points}</td>
                  <td className="hidden pr-3 lg:table-cell">
                    <FormBadges form={row.form} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {zones.length > 0 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-brand-silver">
          {zones.map((z) => (
            <li key={z} className="flex items-center gap-2">
              <span className={`h-3 w-1 rounded ${ZONE_STYLE[z].bar}`} aria-hidden />
              {ZONE_STYLE[z].label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

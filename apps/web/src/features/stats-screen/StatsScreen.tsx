"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import { LoadingStatus } from "@/features/season/LoadingStatus";
import { useSeason } from "@/features/season/useSeason";
import type { SeasonClub } from "@/features/season/lib/types";
import {
  cardRows,
  nextSort,
  scorerRows,
  teamRows,
  type Medal,
  type SortDirection,
  type TeamSortKey,
} from "./lib/view";

type Tab = "scorers" | "cards" | "teams";

const TABS: { id: Tab; label: string }[] = [
  { id: "scorers", label: "Gol krallığı" },
  { id: "cards", label: "Kartlar" },
  { id: "teams", label: "Takımlar" },
];

/**
 * Madalyalar. Bronz marka paletinde yok (docs/BRAND.md); 3. sıra için marka yeşili kullanılıyor.
 */
const MEDAL_STYLE: Record<Medal, string> = {
  gold: "bg-brand-gold text-brand-charcoal",
  silver: "bg-brand-silver text-brand-charcoal",
  bronze: "bg-brand-green text-white",
};

const TEAM_COLUMNS: { key: TeamSortKey; label: string; short: string }[] = [
  { key: "goalsFor", label: "Atılan gol", short: "A" },
  { key: "goalsAgainst", label: "Yenilen gol", short: "Y" },
  { key: "cleanSheets", label: "Gol yemeden biten maç", short: "GYB" },
  { key: "winStreak", label: "En uzun galibiyet serisi", short: "Seri" },
];

const rowClass = (isUser: boolean) =>
  `border-t border-brand-green/25 ${isUser ? "bg-brand-green/30" : "hover:bg-brand-deep/60"}`;

function ClubCell({ club, children }: { club: SeasonClub; children?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <ClubCrest crest={club.crest} name={club.name} size={22} />
      <span className={`truncate ${club.isUser ? "font-bold text-brand-lime" : "text-white"}`}>{children ?? club.name}</span>
    </span>
  );
}

function Empty() {
  return (
    <p className="rounded-2xl border border-brand-green/40 bg-brand-deep/30 px-6 py-12 text-center text-brand-silver">
      Henüz maç oynanmadı. İlk maç gününden sonra istatistikler burada.
    </p>
  );
}

const tableWrap = "overflow-hidden rounded-2xl border border-brand-green/50 bg-brand-deep/30";
const thead = "bg-brand-deep text-xs uppercase tracking-wide text-brand-silver/80";

export function StatsScreen() {
  const { season, loading } = useSeason();
  const [tab, setTab] = useState<Tab>("scorers");
  const [sort, setSort] = useState<{ key: TeamSortKey; direction: SortDirection }>({ key: "goalsFor", direction: "desc" });

  if (loading) return <LoadingStatus label="İstatistikler" />;

  if (!season) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-12 text-center">
        <h1 className="font-display text-3xl font-extrabold italic text-white">İstatistik</h1>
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

  const anyPlayed = season.fixtures.some((f) => f.result);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="font-display text-3xl font-extrabold italic text-white">İstatistik</h1>

      <div role="tablist" aria-label="İstatistik türü" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-lg border px-3 py-1.5 text-sm ${
              tab === t.id ? "border-brand-lime bg-brand-lime/10 text-brand-lime" : "border-brand-green/50 text-brand-silver hover:border-brand-green"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!anyPlayed && tab !== "teams" ? (
        <Empty />
      ) : tab === "scorers" ? (
        <ScorersTable rows={scorerRows(season)} />
      ) : tab === "cards" ? (
        <CardsTable rows={cardRows(season)} />
      ) : (
        <div className={tableWrap}>
          <table className="w-full table-fixed text-sm">
            <thead className={thead}>
              <tr>
                <th scope="col" className="py-2.5 pl-3 text-left">Kulüp</th>
                {TEAM_COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className="w-14 sm:w-20"
                    aria-sort={sort.key === c.key ? (sort.direction === "desc" ? "descending" : "ascending") : "none"}
                  >
                    <button
                      type="button"
                      title={c.label}
                      onClick={() => setSort(nextSort(sort, c.key))}
                      className={`w-full py-2.5 text-center uppercase ${sort.key === c.key ? "text-brand-lime" : "hover:text-white"}`}
                    >
                      {c.short}
                      {sort.key === c.key && <span aria-hidden>{sort.direction === "desc" ? " ↓" : " ↑"}</span>}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {teamRows(season, sort.key, sort.direction).map((r) => (
                <tr key={r.clubId} className={rowClass(r.club.isUser)}>
                  <td className="py-2 pl-3">
                    <ClubCell club={r.club}>
                      <span className="sm:hidden">{r.club.shortName}</span>
                      <span className="hidden sm:inline">{r.club.name}</span>
                    </ClubCell>
                  </td>
                  {TEAM_COLUMNS.map((c) => (
                    <td key={c.key} className={`text-center font-mono ${sort.key === c.key ? "font-bold text-white" : "text-brand-silver"}`}>
                      {r[c.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-brand-green/25 px-3 py-2 text-xs text-brand-silver/70">
            A: atılan · Y: yenilen · GYB: gol yemeden biten maç · Seri: en uzun galibiyet serisi. Sıralamak için başlığa tıkla.
          </p>
        </div>
      )}
    </div>
  );
}

function ScorersTable({ rows }: { rows: ReturnType<typeof scorerRows> }) {
  if (rows.length === 0) return <Empty />;
  return (
    <div className={tableWrap}>
      <table className="w-full table-fixed text-sm">
        <thead className={thead}>
          <tr>
            <th scope="col" className="w-12 py-2.5 pl-3 text-left">#</th>
            <th scope="col" className="text-left">Oyuncu</th>
            <th scope="col" className="hidden w-48 text-left sm:table-cell">Kulüp</th>
            <th scope="col" className="w-14 pr-3 text-right">Gol</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.playerId}-${r.club.id}`} className={rowClass(r.isUser)}>
              <td className="py-2 pl-3">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-bold ${r.medal ? MEDAL_STYLE[r.medal] : "text-brand-silver"}`}
                >
                  {r.rank}
                </span>
              </td>
              <td className="py-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="sm:hidden">
                    <ClubCrest crest={r.club.crest} name={r.club.name} size={20} />
                  </span>
                  <span className={`truncate ${r.isUser ? "font-bold text-brand-lime" : "text-white"}`}>{r.name}</span>
                </span>
              </td>
              <td className="hidden sm:table-cell">
                <ClubCell club={r.club} />
              </td>
              <td className="pr-3 text-right font-mono font-bold text-white">{r.goals}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CardsTable({ rows }: { rows: ReturnType<typeof cardRows> }) {
  if (rows.length === 0) return <Empty />;
  return (
    <div className={tableWrap}>
      <table className="w-full table-fixed text-sm">
        <thead className={thead}>
          <tr>
            <th scope="col" className="w-12 py-2.5 pl-3 text-left">#</th>
            <th scope="col" className="text-left">Oyuncu</th>
            <th scope="col" className="hidden w-48 text-left sm:table-cell">Kulüp</th>
            <th scope="col" className="w-14 text-center" title="Sarı kart">Sarı</th>
            <th scope="col" className="w-20 pr-3 text-center" title="Kırmızı kart">Kırmızı</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.playerId}-${r.club.id}`} className={rowClass(r.isUser)}>
              <td className="py-2 pl-3 font-mono text-xs text-brand-silver">{r.rank}</td>
              <td className="py-2">
                <span className={`block truncate ${r.isUser ? "font-bold text-brand-lime" : "text-white"}`}>{r.name}</span>
              </td>
              <td className="hidden sm:table-cell">
                <ClubCell club={r.club} />
              </td>
              <td className="text-center font-mono text-brand-silver">{r.yellowCards}</td>
              <td className="pr-3 text-center font-mono font-bold text-white">{r.redCards}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

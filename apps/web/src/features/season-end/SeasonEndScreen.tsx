"use client";

import { startNextLocalSeason, type LocalSeason } from "@futballion/matchday";
import { PROMOTION_RELEGATION_SPOTS, ROUNDS_PER_SEASON } from "@futballion/shared";
import Link from "next/link";
import { useState } from "react";
import { loadSeason, saveSeason } from "../season/lib/storage";
import { useSeason } from "../season/useSeason";
import { getSeasonSummary } from "./lib/summary";

const panel = "rounded-xl border border-brand-green/50 bg-brand-deep/40 p-4 sm:p-6";

export function SeasonEndScreen() {
  const { season: loadedSeason, loading } = useSeason();
  const [startedSeason, setStartedSeason] = useState<LocalSeason | null>(null);
  const season = startedSeason ?? loadedSeason;
  const summary = season && getSeasonSummary(season);

  function startNextSeason() {
    if (!season) return;
    const current = loadSeason() ?? season;
    if (current.season !== season.season) {
      setStartedSeason(current);
      return;
    }
    const next = startNextLocalSeason(current, (current.seed + 1) >>> 0);
    if (next === current) return;
    saveSeason(next);
    setStartedSeason(next);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-brand-silver">
      <h1 className="font-display text-3xl font-extrabold italic">Sezon sonu</h1>
      {loading ? (
        <p role="status">Sezon yükleniyor…</p>
      ) : !season ? (
        <div>
          <p>Sezonu görmek için önce kulübünü kur.</p>
          <Link
            href="/kulup-kur"
            className="mt-4 inline-block -skew-x-6 rounded-lg bg-brand-lime px-8 py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal"
          >
            Kulübünü kur
          </Link>
        </div>
      ) : !summary ? (
        <div className={panel} role="status">
          {startedSeason && <p className="mb-2 font-bold text-brand-lime">{season.season}. sezon başladı!</p>}
          <p>Sezon devam ediyor: {Math.min(season.nextRound, ROUNDS_PER_SEASON)}/{ROUNDS_PER_SEASON}. hafta</p>
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-brand-gold/60 bg-brand-gold/10 p-5 text-brand-gold sm:p-7">
            <p className="text-sm font-semibold">{season.season}. sezon · 3. Lig şampiyonu</p>
            <h2 className="mt-1 break-words font-display text-3xl font-extrabold italic">{summary.champion.club.name}</h2>
          </section>

          <section className={panel}>
            <h2 className="font-display text-xl font-bold">Sezon sonucun</h2>
            {summary.userRow && (
              <p className="mt-2">
                {summary.userRow.position === 1
                  ? "3. Lig şampiyonu oldun, bir üst lige çıkma hakkı kazandın!"
                  : `Sezonu ${summary.userRow.position}. sırada bitirdin.`}
                {summary.userRow.position > 1 && summary.promoted.includes(summary.userRow)
                  && " Bir üst lige çıkma hakkı kazandın!"}
                {summary.bottom.includes(summary.userRow) && " 3. Lig en alt kademe olduğu için ligde kaldın."}
              </p>
            )}
            <p className="mt-2 text-sm">Yerel demoda yeni sezon aynı ligde oynanır.</p>
            <button
              type="button"
              onClick={startNextSeason}
              className="mt-4 w-full rounded-lg bg-brand-lime px-5 py-3 font-bold text-brand-charcoal sm:w-auto"
            >
              Yeni sezona başla
            </button>
          </section>

          <section className={panel}>
            <h2 id="final-table" className="font-display text-xl font-bold">Final tablosu</h2>
            <p className="mt-2 text-sm">İlk {PROMOTION_RELEGATION_SPOTS} takım yükselme hakkı kazanır. Son {PROMOTION_RELEGATION_SPOTS} takım 3. Lig’de kalır.</p>
            <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-labelledby="final-table">
              <table className="w-full min-w-max text-left text-sm tabular-nums" aria-labelledby="final-table">
                <thead>
                  <tr className="border-b border-brand-green">
                    {["Sıra", "Takım", "O", "G", "B", "M", "AG", "YG", "Av.", "Puan"].map((label) => (
                      <th key={label} scope="col" className="p-2">{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {summary.table.map((row) => (
                    <tr key={row.clubId} className={`border-b border-brand-green/30 ${summary.promoted.includes(row) ? "text-brand-lime" : ""} ${row.club.isUser ? "bg-brand-green/20 font-bold" : ""}`}>
                      <td className="p-2">{row.position}</td>
                      <th scope="row" className="p-2 font-medium">
                        {row.club.name}
                        {row.club.isUser && <span className="ml-2 text-xs">(Sen)</span>}
                        {summary.bottom.includes(row) && <span className="ml-2 text-xs">(Son {PROMOTION_RELEGATION_SPOTS})</span>}
                      </th>
                      {[row.played, row.won, row.drawn, row.lost, row.goalsFor, row.goalsAgainst, row.goalsFor - row.goalsAgainst, row.points].map((value, index) => (
                        <td key={index} className="p-2">{value}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={panel}>
            <h2 className="font-display text-xl font-bold text-brand-gold">Sezon ödülleri</h2>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="font-bold">Gol krallığı</dt>
                <dd>{summary.topScorers.map((player) => `${player.name} (${player.goals} gol)`).join(", ") || "Gol atan oyuncu kaydı yok."}</dd>
              </div>
              <div>
                <dt className="font-bold">En iyi savunma</dt>
                <dd>{summary.bestDefenses.map((row) => row.club.name).join(", ")} ({summary.bestDefenses[0]?.goalsAgainst} gol yedi)</dd>
              </div>
            </dl>
          </section>
        </>
      )}
    </div>
  );
}

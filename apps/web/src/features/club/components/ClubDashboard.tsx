import Link from "next/link";
import type { ReactNode } from "react";
import { cupLabel } from "../../cup/lib/bracket";
import { ClubCrest } from "../../crest/components/ClubCrest";
import type { ClubDashboardData, DashboardTeam } from "../lib/dashboard";
import { NextMatchClock } from "./NextMatchClock";

const panel = "rounded-2xl border border-white/10 bg-black/55 p-4 shadow-xl ring-1 ring-brand-green/40 backdrop-blur-sm";

function PanelTitle({ children, href }: { children: ReactNode; href?: string }) {
  const text = (
    <span className="flex items-center gap-2 font-display text-xl font-extrabold italic text-white">
      <span aria-hidden className="h-1 w-5 rounded-full bg-brand-lime" />
      {children}
    </span>
  );
  return <h2 className="mb-3">{href ? <Link href={href} className="hover:text-brand-lime">{text}</Link> : text}</h2>;
}

function Team({ team }: { team: DashboardTeam }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      {/* Telefonda arma küçülür; ClubCrest sabit boyut verdiği için kapsayıcı boyutu zorlar. */}
      <span className="size-16 sm:size-28 [&>span]:!size-full">
        <ClubCrest crest={team.crest} name={team.name} size={112} />
      </span>
      <span className="line-clamp-2 max-w-full font-display text-sm leading-tight font-extrabold italic text-white drop-shadow sm:text-2xl">
        {team.name}
      </span>
    </div>
  );
}

export function ClubDashboard({ club, nextMatch, lineup, standings, recent, serverNowMs }: ClubDashboardData & { serverNowMs: number }) {
  return (
    <div className="mx-auto max-w-6xl space-y-4 text-brand-silver">
      <section
        aria-labelledby="siradaki-mac"
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-cover bg-center px-4 py-6 ring-1 ring-brand-green/40 sm:px-8"
        style={{ backgroundImage: "linear-gradient(to bottom, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.75)), url(/brand/stadyum.webp)" }}
      >
        <h1 id="siradaki-mac" className="text-center font-display text-3xl font-extrabold italic text-white sm:text-4xl">
          Sıradaki maç
        </h1>
        {nextMatch ? (
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-4 sm:gap-x-8">
            <div className="col-start-1 row-start-1"><Team team={nextMatch.home} /></div>
            <NextMatchClock id={nextMatch.id} kickoffAt={nextMatch.kickoffAt} serverNowMs={serverNowMs}
              label={nextMatch.kind === "cup" ? cupLabel(nextMatch.round) : `Lig • ${nextMatch.round}. Hafta`} />
            <div className="col-start-3 row-start-1"><Team team={nextMatch.away} /></div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-3">
            <ClubCrest crest={club.crest} name={club.name} size={96} />
            <p className="font-display text-lg font-bold italic">Sıradaki maç yok</p>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className={panel} aria-label="İlk 11">
          <PanelTitle href="/taktik">İlk 11</PanelTitle>
          <LineupPitch lineup={lineup} kit={club.kit} />
        </section>

        <section className={panel} aria-label="Puan durumu">
          <PanelTitle href="/puan-durumu">Puan durumu</PanelTitle>
          <table className="w-full text-left">
            <thead className="text-xs text-brand-silver">
              <tr><th className="w-8 py-1 text-center">#</th><th className="py-1">Kulüp</th><th className="w-8 text-center">O</th><th className="w-10 text-center">P</th></tr>
            </thead>
            <tbody>
              {standings.map(({ position, team, played, points, isUser }) => (
                <tr key={team.id} aria-current={isUser ? "true" : undefined}
                  className={`border-t border-white/10 ${isUser ? "bg-brand-green/35 shadow-[inset_3px_0_0_var(--color-brand-lime)]" : ""}`}>
                  <td className="py-2 text-center font-display text-lg font-extrabold">{position}</td>
                  <td className="py-2">
                    <Link href={isUser ? "/kulup" : `/kulup/${encodeURIComponent(team.id)}`}
                      className="flex items-center gap-2 font-semibold text-brand-silver hover:text-brand-lime">
                      <ClubCrest crest={team.crest} name={team.name} size={28} />
                      <span className="truncate">{team.name}</span>
                    </Link>
                  </td>
                  <td className="text-center tabular-nums">{played}</td>
                  <td className="text-center font-display text-lg font-extrabold tabular-nums text-white">{points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className={panel} aria-label="Son maçlar">
          <PanelTitle href="/fikstur">Son maçlar</PanelTitle>
          {recent.length === 0 ? <p className="py-6 text-center">Henüz maç oynanmadı</p> : (
            <ul className="space-y-2">
              {recent.map(({ id, home, away, homeGoals, awayGoals }) => (
                <li key={id}>
                  <Link href={`/mac/${encodeURIComponent(id)}/canli`}
                    aria-label={`${home.name} ${homeGoals}, ${away.name} ${awayGoals}`}
                    className="grid grid-cols-[auto_1fr_auto_1fr_auto] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-2 hover:border-brand-lime/60">
                    <ClubCrest crest={home.crest} name={home.name} size={32} />
                    <span className="truncate text-sm font-semibold text-white">{home.name}</span>
                    <span className="rounded-lg border border-brand-lime px-2 py-0.5 font-display text-lg font-extrabold tabular-nums text-brand-lime">
                      {homeGoals} – {awayGoals}
                    </span>
                    <span className="truncate text-right text-sm font-semibold text-white">{away.name}</span>
                    <ClubCrest crest={away.crest} name={away.name} size={32} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function LineupPitch({ lineup, kit }: Pick<ClubDashboardData, "lineup"> & { kit: ClubDashboardData["club"]["kit"] }) {
  return (
    <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-white/20 bg-[repeating-linear-gradient(to_bottom,var(--color-brand-deep)_0_10%,var(--color-brand-green)_10%_20%)]">
      <svg aria-hidden viewBox="0 0 100 125" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none" stroke="rgb(255 255 255 / 0.55)" strokeWidth="0.6">
        <rect x="3" y="3" width="94" height="119" />
        <line x1="3" y1="62.5" x2="97" y2="62.5" />
        <circle cx="50" cy="62.5" r="11" />
        <rect x="25" y="3" width="50" height="17" /><rect x="25" y="105" width="50" height="17" />
        <rect x="39" y="3" width="22" height="6" /><rect x="39" y="116" width="22" height="6" />
      </svg>
      {lineup ? lineup.players.map(({ id, name, shirtNumber, keeper, x, y }) => (
        <Link key={id} href={`/oyuncu/${encodeURIComponent(id)}`} aria-label={`${shirtNumber} ${name}`}
          className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform hover:scale-110"
          style={{ left: `${x}%`, top: `${y}%` }}>
          <Shirt number={shirtNumber} primary={keeper ? "#A6FF4D" : kit.primary} secondary={keeper ? "#0E0F14" : kit.secondary} />
        </Link>
      )) : (
        <div className="absolute inset-0 flex items-center justify-center">
          <Link href="/taktik" className="rounded-xl bg-brand-lime px-5 py-2 font-display font-extrabold italic text-brand-charcoal">
            Taktik kur
          </Link>
        </div>
      )}
    </div>
  );
}

function Shirt({ number, primary, secondary }: { number: number; primary: string; secondary: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-10 drop-shadow-[0_3px_3px_rgba(0,0,0,0.6)] sm:size-11" aria-hidden>
      <path d="M8 2 3 5l2 5 3-1v13h8V9l3 1 2-5-5-3a4 4 0 0 1-8 0Z" fill={primary} stroke={secondary} strokeWidth="1" strokeLinejoin="round" />
      <text x="12" y="17" textAnchor="middle" fontSize="7" fontWeight="800" fill={secondary} stroke={primary} strokeWidth="0.3"
        className="font-display">{number}</text>
    </svg>
  );
}

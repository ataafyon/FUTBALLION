import { FACILITY_LABELS, FACILITY_MIN_LEVEL, FACILITY_TYPES, ROLE_LABELS, ROLES, type Club } from "@futballion/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { ClubCrest } from "../../crest/components/ClubCrest";
import type { ClubAppearance, NextClubMatch, SquadSummary } from "../lib/club";
import { ClubTrophies } from "./ClubTrophies";

const panel = "rounded-2xl border border-brand-green bg-brand-deep p-6";
const title = "font-display text-xl font-bold italic";
const ageFormat = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
const matchDateFormat = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});
const shortcuts = [
  { href: "/kadro", label: "Kadro" },
  { href: "/taktik", label: "Taktik" },
  { href: "/fikstur", label: "Fikstür" },
];

export function ClubOverview({ club, squad, nextMatch, facilities, matchStatus = "Sıradaki maç yok", editButton, editor }: {
  club: ClubAppearance & Pick<Club, "name" | "shortName">;
  squad: SquadSummary;
  nextMatch: NextClubMatch | null;
  facilities?: Club["facilities"];
  matchStatus?: string;
  editButton?: ReactNode;
  editor?: ReactNode;
}) {
  const kits = [
    { label: "İç saha", colors: club.kits.home },
    { label: "Deplasman", colors: club.kits.away },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-brand-silver">
      <section className={`${panel} flex flex-col items-start gap-6 sm:flex-row sm:items-center`}>
        <ClubCrest crest={club.crest} name={club.name} size={144} />
        <div className="min-w-0 flex-1">
          <p className="font-display font-bold tracking-widest">{club.shortName}</p>
          <h1 className="break-words font-display text-4xl font-extrabold italic">{club.name}</h1>
          <dl className="mt-4 flex flex-wrap gap-4 text-sm">
            {kits.map(({ label, colors }) => colors && (
              <div key={label} className="flex items-center gap-2">
                <dt>{label}</dt>
                <dd className="flex gap-1">
                  <span aria-label={`Ana renk ${colors.primary}`} role="img" className="size-5 rounded-full border border-brand-silver" style={{ backgroundColor: colors.primary }} />
                  <span aria-label={`İkinci renk ${colors.secondary}`} role="img" className="size-5 rounded-full border border-brand-silver" style={{ backgroundColor: colors.secondary }} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
        {editButton}
      </section>

      {editor}

      <ClubTrophies trophies={[]} />

      <nav aria-label="Kulüp kısayolları" className="flex flex-wrap gap-3">
        {shortcuts.map(({ href, label }) => (
          <Link key={href} href={href} className="rounded-lg border border-brand-green px-5 py-2 font-semibold hover:bg-brand-deep">
            {label}
          </Link>
        ))}
      </nav>

      <div className="grid gap-5 md:grid-cols-2">
        <section className={panel}>
          <h2 className={title}>Kadro özeti</h2>
          <p className="mt-3">
            {squad.count} oyuncu
            {squad.averageAge !== null && ` · Ortalama yaş ${ageFormat.format(squad.averageAge)}`}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            {ROLES.filter((role) => squad.roles[role] > 0).map((role) => (
              <div key={role} className="flex justify-between gap-2 rounded-lg bg-brand-charcoal px-3 py-2">
                <dt>{ROLE_LABELS[role]}</dt>
                <dd>{squad.roles[role]}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={panel}>
          <h2 className={title}>Sıradaki maç</h2>
          {nextMatch ? (
            <div className="mt-4 flex items-center gap-4">
              <ClubCrest crest={nextMatch.opponent.crest} name={nextMatch.opponent.name} size={56} />
              <div>
                <p className="font-semibold">{nextMatch.opponent.name}</p>
                <p className="text-sm">{nextMatch.fixture.round}. hafta · {nextMatch.atHome ? "İç saha" : "Deplasman"}</p>
                <time dateTime={nextMatch.fixture.kickoffAt} className="text-sm">
                  {matchDateFormat.format(new Date(nextMatch.fixture.kickoffAt))}
                </time>
              </div>
            </div>
          ) : (
            <p className="mt-3">{matchStatus}</p>
          )}
        </section>
      </div>

      <section className={panel}>
        <h2 className={title}>Tesisler</h2>
        <dl className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FACILITY_TYPES.map((facility) => (
            <div key={facility} className="flex justify-between gap-2 rounded-lg bg-brand-charcoal px-3 py-2 text-sm">
              <dt>{FACILITY_LABELS[facility]}</dt>
              <dd className="shrink-0 font-semibold">Seviye {facilities?.[facility]?.level ?? FACILITY_MIN_LEVEL}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

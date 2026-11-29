"use client";

import { FACILITY_LABELS, FACILITY_TYPES, ROLE_LABELS, ROLES } from "@futballion/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import { useSeason } from "@/features/season/useSeason";
import { loadClub } from "@/features/team-builder/lib/storage";
import { findNextMatch, summarizeSquad, type LocalClub } from "../lib/club";
import { AppearanceEditor } from "./AppearanceEditor";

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

export function ClubScreen() {
  const [club, setClub] = useState<LocalClub | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const { season, loading } = useSeason();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- yerel kayıt yalnızca tarayıcıda okunur
    setClub(loadClub());
  }, []);

  if (club === undefined) return <p role="status">Kulüp yükleniyor…</p>;
  if (!club) {
    return (
      <section className={`mx-auto max-w-3xl text-center ${panel}`}>
        <h1 className="font-display text-3xl font-extrabold italic">Kulüp</h1>
        <p className="mt-3">Henüz bir kulübün yok. Adını, renklerini ve 25 oyuncunu seçerek başla.</p>
        <Link href="/kulup-kur" className="mt-6 inline-block rounded-lg bg-brand-lime px-8 py-3 font-bold text-brand-charcoal">
          Kulübünü kur
        </Link>
      </section>
    );
  }

  const squad = summarizeSquad(club.players);
  const nextMatch = findNextMatch(season, club.id);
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
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal">
            Logoyu düzenle
          </button>
        )}
      </section>

      {editing && (
        <AppearanceEditor
          club={club}
          onCancel={() => setEditing(false)}
          onSave={(updated) => {
            setClub(updated);
            setEditing(false);
          }}
        />
      )}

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
            <p className="mt-3">{loading ? "Fikstür yükleniyor…" : season ? "Sıradaki maç yok" : "Fikstür yakında"}</p>
          )}
        </section>
      </div>

      <section className={panel}>
        <h2 className={title}>Tesisler</h2>
        <dl className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FACILITY_TYPES.map((facility) => (
            <div key={facility} className="flex justify-between gap-2 rounded-lg bg-brand-charcoal px-3 py-2 text-sm">
              <dt>{FACILITY_LABELS[facility]}</dt>
              <dd className="shrink-0 font-semibold">Seviye 1</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

"use client";

import { ratingFromAttributes } from "@futballion/engine";
import { fatigueMultiplier, recoveryRate, experienceBonus, physicalMultiplier, ROLE_LABELS, type Player } from "@futballion/shared";
import { getPlayerRole } from "../squad/lib/squad";
import Link from "next/link";
import { useEffect, useState } from "react";
import { loadClub } from "@/features/team-builder/lib/storage";
import { PlayerAttributes } from "./PlayerAttributes";
import { developmentExpectation } from "./lib/development";
import { signedPercent } from "./lib/display";

function PlayerStatus({ player }: { player: Player }) {
  const age = player.age;
  const number = (value: number) => value.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
  const experience = Math.round(experienceBonus(age) * 100);
  const physical = Math.round((physicalMultiplier(age) - 1) * 100);
  const fields = [
    { label: "Enerji", value: `${Math.round(player.condition)}/100` },
    { label: "Moral", value: `${player.morale}/100` },
    { label: "Sakatlık", value: player.injury ? `${player.injury.matchesRemaining} maç kaldı` : "Yok" },
    { label: "Ceza", value: player.suspensionMatches > 0 ? `${player.suspensionMatches} maç kaldı` : "Yok" },
    { label: "Sözleşme", value: `${player.contractYears} yıl kaldı` },
    { label: "Maaş", value: `${player.salary.toLocaleString("tr-TR")} AS / maç günü` },
  ];

  return (
    <section className="rounded-2xl border border-brand-green/60 bg-brand-deep/40 p-4 sm:p-6">
      <h2 className="mb-4 font-display text-2xl font-bold italic">Oyuncu durumu</h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {fields.map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-brand-green/60 bg-brand-charcoal p-3">
            <dt className="text-sm text-brand-silver/80">{label}</dt>
            <dd className="mt-1 font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-4 flex flex-wrap gap-3 text-sm text-brand-silver">
        <li><span aria-hidden="true">◐ </span>Yorulma ×{number(fatigueMultiplier(age))}</li>
        <li><span aria-hidden="true">↻ </span>Toparlanma +{number(recoveryRate(age))} enerji/saat</li>
        <li><span aria-hidden="true">↗ </span>Hız ve ivme {signedPercent(physical)}</li>
        <li><span aria-hidden="true">◎ </span>Kritik anlarda tecrübe {signedPercent(experience)}</li>
        {age >= 30 && <li><span aria-hidden="true">★ </span>Liderlik ve %15 daha az kart</li>}
      </ul>
    </section>
  );
}

export function PlayerDetails({ id, remote }: { id: string; remote?: Player | null }) {
  const [player, setPlayer] = useState<Player | null | undefined>(undefined);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Kulüp kaydı yalnızca tarayıcıda okunabilir.
    setPlayer(loadClub()?.players.find((entry) => entry.id === id) ?? null);
  }, [id]);

  const displayed = remote === undefined ? player : remote;

  return (
    <div className="mx-auto max-w-5xl space-y-6 text-brand-silver">
      <Link href="/kadro" className="inline-block rounded-lg border border-brand-green px-3 py-2 text-sm hover:border-brand-lime">
        <span aria-hidden="true">← </span>Kadroya dön
      </Link>
      {displayed === undefined ? (
        <p role="status">Oyuncu yükleniyor…</p>
      ) : displayed === null ? (
        <section className="rounded-2xl border border-brand-green bg-brand-deep p-8">
          <h1 className="font-display text-3xl font-extrabold italic">404 · Oyuncu bulunamadı</h1>
          <p className="mt-2">Bu oyuncu kulüp kadrosunda bulunamadı.</p>
        </section>
      ) : (
        <>
          <header className="flex flex-wrap items-center gap-4 rounded-2xl border border-brand-green bg-brand-deep p-5 sm:gap-6 sm:p-8">
            <div className="flex min-w-20 flex-col items-center rounded-xl border border-brand-green bg-brand-charcoal px-3 py-2">
              <span className="text-xs">Forma no</span>
              <span className="font-display text-4xl font-extrabold italic sm:text-5xl">{displayed.shirtNumber}</span>
            </div>
            <div className="min-w-0 flex-1 basis-40">
              <h1 className="font-display text-3xl font-extrabold break-words italic sm:text-5xl">
                {displayed.firstName} {displayed.lastName}
              </h1>
              <p className="mt-1 text-sm">{ROLE_LABELS[getPlayerRole(displayed)]} · {displayed.age} yaş</p>
              <p className="mt-3 inline-block rounded-full border border-brand-green bg-brand-charcoal px-3 py-1 text-sm">
                Gelişim beklentisi: <strong>{developmentExpectation(displayed.age)}</strong>
              </p>
            </div>
            <div className="flex min-w-24 flex-col items-center rounded-xl border border-brand-green bg-brand-charcoal px-3 py-2">
              <span className="text-xs">Genel güç</span>
              <strong className="font-display text-4xl font-extrabold italic text-brand-lime sm:text-5xl">
                {ratingFromAttributes(displayed.position, displayed.attributes)}
              </strong>
            </div>
          </header>
          <PlayerStatus player={displayed} />
          <PlayerAttributes attributes={displayed.attributes} />
        </>
      )}
    </div>
  );
}

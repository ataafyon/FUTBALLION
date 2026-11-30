"use client";

import { ratingFromAttributes } from "@futballion/engine";
import { ROLE_LABELS, type Player } from "@futballion/shared";
import { getPlayerRole } from "../squad/lib/squad";
import Link from "next/link";
import { useEffect, useState } from "react";
import { loadClub } from "@/features/team-builder/lib/storage";
import { PlayerAttributes } from "./PlayerAttributes";
import { developmentExpectation } from "./lib/development";

function PlayerStatus({ player }: { player: Player }) {
  const fields = [
    { label: "Kondisyon", value: `${player.condition}/100` },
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
    </section>
  );
}

export function PlayerScreen({ id }: { id: string }) {
  const [player, setPlayer] = useState<Player | null | undefined>(undefined);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Kulüp kaydı yalnızca tarayıcıda okunabilir.
    setPlayer(loadClub()?.players.find((entry) => entry.id === id) ?? null);
  }, [id]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 text-brand-silver">
      <Link href="/kadro" className="inline-block rounded-lg border border-brand-green px-3 py-2 text-sm hover:border-brand-lime">
        <span aria-hidden="true">← </span>Kadroya dön
      </Link>
      {player === undefined ? (
        <p role="status">Oyuncu yükleniyor…</p>
      ) : player === null ? (
        <section className="rounded-2xl border border-brand-green bg-brand-deep p-8">
          <h1 className="font-display text-3xl font-extrabold italic">404 · Oyuncu bulunamadı</h1>
          <p className="mt-2">Bu oyuncu bu tarayıcıdaki kulüp kadrosunda bulunamadı.</p>
        </section>
      ) : (
        <>
          <header className="flex flex-wrap items-center gap-4 rounded-2xl border border-brand-green bg-brand-deep p-5 sm:gap-6 sm:p-8">
            <div className="flex min-w-20 flex-col items-center rounded-xl border border-brand-green bg-brand-charcoal px-3 py-2">
              <span className="text-xs">Forma no</span>
              <span className="font-display text-4xl font-extrabold italic sm:text-5xl">{player.shirtNumber}</span>
            </div>
            <div className="min-w-0 flex-1 basis-40">
              <h1 className="font-display text-3xl font-extrabold break-words italic sm:text-5xl">
                {player.firstName} {player.lastName}
              </h1>
              <p className="mt-1 text-sm">{ROLE_LABELS[getPlayerRole(player)]} · {player.age} yaş</p>
              <p className="mt-3 inline-block rounded-full border border-brand-green bg-brand-charcoal px-3 py-1 text-sm">
                Gelişim beklentisi: <strong>{developmentExpectation(player.age)}</strong>
              </p>
            </div>
            <div className="flex min-w-24 flex-col items-center rounded-xl border border-brand-green bg-brand-charcoal px-3 py-2">
              <span className="text-xs">Genel güç</span>
              <strong className="font-display text-4xl font-extrabold italic text-brand-lime sm:text-5xl">
                {ratingFromAttributes(player.position, player.attributes)}
              </strong>
            </div>
          </header>
          <PlayerStatus player={player} />
          <PlayerAttributes attributes={player.attributes} />
        </>
      )}
    </div>
  );
}

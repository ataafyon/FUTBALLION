"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSeason } from "../../season/useSeason";
import { loadClub } from "../../team-builder/lib/storage";
import { findNextMatch, summarizeSquad, type LocalClub } from "../lib/club";
import { AppearanceEditor } from "./AppearanceEditor";
import { ClubOverview } from "./ClubOverview";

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
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep p-6 text-center">
        <h1 className="font-display text-3xl font-extrabold italic">Kulüp</h1>
        <p className="mt-3">Henüz bir kulübün yok. Adını, renklerini ve 25 oyuncunu seçerek başla.</p>
        <Link href="/kulup-kur" className="mt-6 inline-block rounded-lg bg-brand-lime px-8 py-3 font-bold text-brand-charcoal">
          Kulübünü kur
        </Link>
      </section>
    );
  }

  return (
    <ClubOverview
      club={club}
      squad={summarizeSquad(club.players)}
      nextMatch={findNextMatch(season, club.id)}
      matchStatus={loading ? "Fikstür yükleniyor…" : season ? "Sıradaki maç yok" : "Fikstür yakında"}
      editButton={!editing && (
        <button type="button" onClick={() => setEditing(true)} className="rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal">
          Logoyu düzenle
        </button>
      )}
      editor={editing && (
        <AppearanceEditor
          club={club}
          onCancel={() => setEditing(false)}
          onSave={(updated) => {
            setClub(updated);
            setEditing(false);
          }}
        />
      )}
    />
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { DEFAULT_TEAM_INSTRUCTIONS, FORMATIONS, type Formation, type MatchEvent } from "@futballion/shared";
import { INSTRUCTIONS, instructionKeys } from "../tactics/lib/instructions";
import { halftimeStats, type ManagerPanel, type Swap } from "./broadcast";
import { submitIntervention } from "./submit-intervention";
import { DEFAULT_FORMATION } from "./lineups";

const control = "rounded border border-brand-green bg-brand-charcoal p-2 text-brand-silver";

function InterventionForm({ id, manager, locked, currentFormation }: {
  id: string; manager: ManagerPanel; locked: boolean; currentFormation: Formation;
}) {
  const [instructions, setInstructions] = useState(manager.saved?.instructions ?? manager.instructions ?? DEFAULT_TEAM_INSTRUCTIONS);
  const [formation, setFormation] = useState(manager.saved?.formation ?? currentFormation);
  const [swaps, setSwaps] = useState<Swap[]>(manager.saved?.substitutions ?? []);
  const [outgoingId, setOutgoing] = useState("");
  const [incomingId, setIncoming] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const outgoing = manager.lineup.find((p) => p.id === outgoingId);
  const lineup = manager.lineup.filter((p) => !swaps.some((swap) => swap.outgoingId === p.id));
  const bench = manager.bench.filter((p) => p.keeper === outgoing?.keeper && !swaps.some((swap) => swap.incomingId === p.id));

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || pending) return;
    setPending(true);
    try {
      const error = await submitIntervention(id, manager.clubId, crypto.randomUUID(), { instructions, substitutions: swaps, formation });
      setMessage(error ?? "Müdahale kaydedildi.");
    } catch {
      setMessage("Müdahale kaydedilemedi. Tekrar deneyin.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} aria-label="Devre arası müdahalesi">
      <fieldset disabled={locked || pending} className="space-y-3 disabled:opacity-60">
        <legend className="font-display text-lg font-bold">Takım talimatları</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="grid gap-1">Diziliş
            <select className={control} value={formation} onChange={(event) => {
              const selected = FORMATIONS.find((value) => value === event.currentTarget.value);
              if (selected) setFormation(selected);
            }}>
              {FORMATIONS.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          {instructionKeys.map((key) => {
            // Taktik ekranıyla aynı adlar (tek kaynak): "Karma", "Geride / İleride"…
            const { label, options } = INSTRUCTIONS[key];
            return (
              <label key={key} className="grid gap-1">{label}
                <select className={control} value={instructions[key]} onChange={(event) =>
                  setInstructions({ ...instructions, [key]: event.currentTarget.value })}>
                  {Object.entries(options).map(([value, [name]]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
            );
          })}
        </div>
        <h3 className="font-display font-bold">Oyuncu değişikliği</h3>
        <p>{manager.remainingChanges - swaps.length} değişiklik · {manager.remainingWindows} pencere kaldı. Devre arası pencere harcamaz.</p>
        {swaps.map((swap) => (
          <div key={swap.outgoingId} className="flex flex-wrap items-center gap-2">
            <span>{manager.lineup.find((p) => p.id === swap.outgoingId)?.name} → {manager.bench.find((p) => p.id === swap.incomingId)?.name}</span>
            <button type="button" className={control} onClick={() => setSwaps(swaps.filter((item) => item !== swap))}>Kaldır</button>
          </div>
        ))}
        {swaps.length < manager.remainingChanges && (
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1">Çıkan oyuncu
              <select className={control} value={outgoingId} onChange={(event) => { setOutgoing(event.target.value); setIncoming(""); }}>
                <option value="">Oyuncu seç</option>
                {lineup.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="grid gap-1">Giren oyuncu
              <select className={control} disabled={!outgoing} value={incomingId} onChange={(event) => setIncoming(event.target.value)}>
                <option value="">Yedek seç</option>
                {bench.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <button type="button" className={control} disabled={!outgoingId || !incomingId} onClick={() => {
              setSwaps([...swaps, { outgoingId, incomingId }]);
              setOutgoing("");
              setIncoming("");
            }}>Ekle</button>
          </div>
        )}
        <button type="submit" className="rounded bg-brand-lime px-4 py-2 font-bold text-brand-charcoal">Kaydet</button>
      </fieldset>
      {message && <p role="status" className="mt-2">{message}</p>}
    </form>
  );
}

export function Halftime({ id, homeId, homeName, awayName, events, remainingMs, manager, currentFormation = DEFAULT_FORMATION }: {
  id: string; homeId: string; homeName: string; awayName: string;
  events: MatchEvent[]; remainingMs: number; manager: ManagerPanel | null; currentFormation?: Formation;
}) {
  const { home, away } = halftimeStats(events, homeId);
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const countdown = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  return (
    <section className="space-y-3 rounded-2xl border border-brand-green bg-brand-deep p-5 text-brand-silver">
      <h1 className="font-display text-2xl font-bold">Devre arası</h1>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-center">
        <p className="break-words font-semibold">{homeName}</p>
        <p className="font-display text-3xl font-bold tabular-nums"
          aria-label={`İlk yarı skoru: ${homeName} ${home.goals}, ${awayName} ${away.goals}`}>{home.goals} – {away.goals}</p>
        <p className="break-words font-semibold">{awayName}</p>
      </div>
      <p className="text-sm">Sayılarda soldaki {homeName}, sağdaki {awayName}.</p>
      <dl className="grid grid-cols-3 gap-2">
        <div><dt>Şut</dt><dd>{home.shots} – {away.shots}</dd></div>
        <div><dt>Korner</dt><dd>{home.corners} – {away.corners}</dd></div>
        <div><dt>Kart</dt><dd>{home.cards} – {away.cards}</dd></div>
      </dl>
      {seconds > 0
        ? <p>Kalan süre <output aria-label="Kalan süre" className="tabular-nums text-brand-lime">{countdown}</output></p>
        : <p role="status">İkinci yarı başlıyor…</p>}
      {manager && <InterventionForm id={id} manager={manager} currentFormation={currentFormation} locked={seconds === 0} />}
    </section>
  );
}

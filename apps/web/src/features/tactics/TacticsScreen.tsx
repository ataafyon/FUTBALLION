"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { canPlaySlot, isAvailable, naturalRole } from "@futballion/bot-manager";
import { FORMATIONS, ROLE_LABELS, type Player, type SubstitutionRule, type Tactic } from "@futballion/shared";
import { useToast } from "../notifications/ToastProvider";
import { loadClub, type SavedClub } from "../team-builder/lib/storage";
import { EnergyValue } from "../squad/EnergyValue";
import { fullName } from "../squad/lib/squad";
import { saveRemoteTactic } from "./lib/actions";
import { INSTRUCTIONS, instructionKeys, isInstructionValue } from "./lib/instructions";
import { assignStarter, changeFormation, createTactic, getSlots, MAX_SUBSTITUTES, reconcileSubstitutionPlan, toggleSubstitute } from "./lib/lineup";
import { loadTactic, saveTactic } from "./lib/storage";
import { PushOfferCard } from "../notifications/PushOfferCard";

const control = "min-h-11 rounded-lg border border-brand-green bg-brand-charcoal px-3 text-brand-silver";
const panel = "min-w-0 space-y-3 rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm";

function Pitch({ tactic, players, selected, onSelect }: {
  tactic: Tactic; players: Player[]; selected: number; onSelect: (index: number) => void;
}) {
  return (
    <div className="relative mx-auto aspect-[4/5] w-full max-w-md rounded-xl bg-brand-deep">
      <svg viewBox="0 0 320 400" aria-hidden="true" className="absolute inset-0 h-full w-full text-brand-silver/55"
        fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="9" y="9" width="302" height="382" rx="4" />
        <path d="M9 200h302 M66 9v61h188V9 M66 391v-61h188v61 M119 9v22h82V9 M119 391v-22h82v22" />
        <circle cx="160" cy="200" r="38" />
        <circle cx="160" cy="200" r="2" fill="currentColor" />
      </svg>
      {getSlots(tactic.formation).map((slot, index) => {
        const { role, x, y } = slot;
        const player = players.find((p) => p.id === tactic.startingEleven[index]);
        return (
          <button key={index} type="button" onClick={() => onSelect(index)} aria-pressed={index === selected}
            aria-label={`${index + 1}. yuva, ${ROLE_LABELS[role]}: ${player ? fullName(player) : "Boş"}`}
            className={`absolute min-h-11 w-[19%] max-w-20 -translate-x-1/2 -translate-y-1/2 rounded-lg border px-1 text-xs font-semibold ${index === selected ? "border-brand-lime bg-brand-deep text-brand-lime" : "border-brand-green bg-brand-charcoal text-brand-silver"}`}
            title={ROLE_LABELS[role]} style={{ left: `${x}%`, top: `${y}%` }}>
            <span className="block truncate">{ROLE_LABELS[role]}</span>
            <span className="block truncate">{player ? player.lastName : "Boş"}</span>
            {player && <EnergyValue condition={player.condition} />}
          </button>
        );
      })}
    </div>
  );
}

function TacticEditor({ players, initial, localClub }: { players: Player[]; initial: Tactic; localClub?: SavedClub }) {
  const [tactic, setTactic] = useState(initial);
  const [selected, setSelected] = useState(0);
  const [isSaving, startSaving] = useTransition();
  const [savedRemote, setSavedRemote] = useState(false);
  const toast = useToast();
  const slot = getSlots(tactic.formation)[selected];
  const starter = players.find((p) => p.id === tactic.startingEleven[selected]);
  const benchOptions = players.filter((p) => isAvailable(p) && !tactic.startingEleven.includes(p.id) && !tactic.substitutes.includes(p.id));
  function update(next: Tactic) {
    setTactic(reconcileSubstitutionPlan(next));
  }

  function save() {
    if (localClub) {
      if (saveTactic(localClub, tactic)) toast.success("Taktik bu tarayıcıya kaydedildi.");
      else toast.error("Taktik kaydedilemedi.");
      return;
    }
    // GEL-12: taktik çevrimdışı kaydedilemez; sunucu doğrulaması şart (adil oyun).
    if (!navigator.onLine) {
      toast.error("Çevrimdışıyken taktik kaydedilemez. Bağlantı gelince tekrar dene.");
      return;
    }
    startSaving(async () => {
      try {
        const { error } = await saveRemoteTactic(tactic);
        if (error) toast.error(error);
        else {
          toast.success("Taktik kaydedildi.");
          setSavedRemote(true);
        }
      } catch {
        toast.error("Taktik kaydedilemedi. Tekrar dene.");
      }
    });
  }

  return (
    <section className="mx-auto max-w-5xl space-y-4 text-brand-silver">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold italic">Taktik</h1>
        <button type="button" className="min-h-11 rounded-lg bg-brand-lime px-4 font-bold text-brand-charcoal disabled:opacity-60"
          onClick={save} disabled={isSaving}>
          {isSaving ? "Kaydediliyor…" : "Taktiği kaydet"}
        </button>
      </div>
      <PushOfferCard show={savedRemote} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={panel}>
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">İlk 11</h2>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1">
              Diziliş
              <select className={control} value={tactic.formation} onChange={(event) => {
                const formation = FORMATIONS.find((value) => value === event.target.value);
                if (formation) {
                  update(changeFormation(tactic, formation, players));
                  setSelected(0);
                }
              }}>
                {FORMATIONS.map((formation) => <option key={formation}>{formation}</option>)}
              </select>
            </label>
          </div>
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">İlk 11</h2>
          <Pitch tactic={tactic} players={players} selected={selected} onSelect={setSelected} />
          <label className="grid gap-1">
            {selected + 1}. yuva · {ROLE_LABELS[slot.role]}
            <select className={`${control} w-full`} value={tactic.startingEleven[selected]}
              onChange={(event) => update(assignStarter(tactic, selected, event.target.value, players))}>
              <option value="">Boş bırak</option>
              {players.filter((p) => p.id === starter?.id || (isAvailable(p) && canPlaySlot(p, slot.role))).map((p) => <option key={p.id} value={p.id}>#{p.shirtNumber} {fullName(p)} · {ROLE_LABELS[naturalRole(p)]} · Enerji %{Math.round(p.condition)}</option>)}
            </select>
          </label>
          {starter && (
            <p role="status" className="text-sm font-semibold">{fullName(starter)} · Asıl rolü {ROLE_LABELS[naturalRole(starter)]}</p>
          )}
        </section>
        <div className="space-y-4">
          <section className={panel}>
            <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Yedekler · {tactic.substitutes.length}/{MAX_SUBSTITUTES}</h2>
            <ul className="space-y-2">
              {tactic.substitutes.map((id) => {
                const player = players.find((p) => p.id === id);
                return player && (
                  <li key={id} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2"><span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-brand-green bg-brand-deep font-display text-lg font-extrabold tabular-nums text-brand-silver">{player.shirtNumber}</span>{fullName(player)}</span>
                    <EnergyValue condition={player.condition} />
                    <button type="button" className={control} aria-label={`${fullName(player)} yedeklerden çıkar`}
                      onClick={() => update(toggleSubstitute(tactic, id))}>Çıkar</button>
                  </li>
                );
              })}
            </ul>
            <label className="grid gap-1">
              Yedek ekle
              <select className={`${control} w-full disabled:opacity-60`} value="" disabled={tactic.substitutes.length >= MAX_SUBSTITUTES || !benchOptions.length}
                onChange={(event) => update(toggleSubstitute(tactic, event.target.value))}>
                <option value="">Oyuncu seç</option>
                {benchOptions.map((p) => <option key={p.id} value={p.id}>#{p.shirtNumber} {fullName(p)} · {ROLE_LABELS[naturalRole(p)]} · Enerji %{Math.round(p.condition)}</option>)}
              </select>
            </label>
          </section>
          <SubstitutionPlan tactic={tactic} players={players} onChange={update} />
          <section className={panel}>
            <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Takım talimatları</h2>
            {instructionKeys.map((key) => (
              <fieldset key={key} className="space-y-1">
                <legend className="font-semibold">{INSTRUCTIONS[key].label}</legend>
                {Object.entries(INSTRUCTIONS[key].options).map(([value, [label, description]]) => (
                  <label key={value} className="flex min-h-11 items-start gap-2 rounded-lg px-2 py-1 text-sm">
                    <input type="radio" name={key} className="mt-1 accent-brand-lime" checked={tactic.instructions[key] === value}
                      onChange={() => {
                        if (isInstructionValue(key, value)) update({ ...tactic, instructions: { ...tactic.instructions, [key]: value } });
                      }} />
                    <span><strong>{label}</strong> · {description}</span>
                  </label>
                ))}
              </fieldset>
            ))}
          </section>
        </div>
      </div>
    </section>
  );
}

function SubstitutionPlan({ tactic, players, onChange }: {
  tactic: Tactic;
  players: Player[];
  onChange: (tactic: Tactic) => void;
}) {
  const [outgoingId, setOutgoing] = useState("");
  const [incomingId, setIncoming] = useState("");
  const [condition, setCondition] = useState<SubstitutionRule["condition"]>("minute");
  const [minute, setMinute] = useState(60);
  const [threshold, setThreshold] = useState(60);
  const plan = tactic.substitutionPlan ?? [];
  const starters = players.filter((player) => tactic.startingEleven.includes(player.id));
  const outgoing = starters.find((player) => player.id === outgoingId);
  const reserves = players.filter((player) => tactic.substitutes.includes(player.id) &&
    (player.position === "GK") === (outgoing?.position === "GK"));
  const incoming = reserves.find((player) => player.id === incomingId);
  const name = (id: string) => {
    const player = players.find((candidate) => candidate.id === id);
    return player ? fullName(player) : "Oyuncu";
  };

  return (
    <section className={panel}>
      <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Değişiklik planı · {plan.length}/5</h2>
      <p className="text-sm">Devre arası · 46. dakika</p>
      <ol className="space-y-2">
        {plan.map((rule, index) => (
          <li key={index} className="flex items-center justify-between gap-2 text-sm">
            <span>{rule.minute}′ · {name(rule.outgoingId)} → {name(rule.incomingId)}
              {rule.condition === "leading" && " · Öndeysek"}
              {rule.condition === "fitness" && ` · Enerji %${rule.threshold} altındaysa`}
            </span>
            <button type="button" className={control}
              aria-label={`${rule.minute}′ ${name(rule.outgoingId)} → ${name(rule.incomingId)} kuralını sil`}
              onClick={() => onChange({ ...tactic, substitutionPlan: plan.filter((_, i) => i !== index) })}>Sil</button>
          </li>
        ))}
      </ol>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1">Çıkan oyuncu
          <select className={control} value={outgoing?.id ?? ""} onChange={(event) => {
            setOutgoing(event.target.value);
            setIncoming("");
          }}>
            <option value="">Oyuncu seç</option>
            {starters.map((player) => <option key={player.id} value={player.id}>{fullName(player)}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Giren oyuncu
          <select className={control} value={incoming?.id ?? ""} disabled={!outgoing}
            onChange={(event) => setIncoming(event.target.value)}>
            <option value="">Yedek seç</option>
            {reserves.map((player) => <option key={player.id} value={player.id}>{fullName(player)}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Koşul
          <select className={control} value={condition} onChange={(event) => {
            const value = event.target.value;
            if (value === "minute" || value === "leading" || value === "fitness") setCondition(value);
          }}>
            <option value="minute">Belirli dakikada</option>
            <option value="leading">Öndeysek</option>
            <option value="fitness">Enerji eşik altındaysa</option>
          </select>
        </label>
        <label className="grid gap-1">{condition === "minute" ? "Dakika" : "Bu dakikadan itibaren"}
          <input className={control} type="number" min={1} max={90} value={minute || ""}
            onChange={(event) => setMinute(Number(event.target.value))} />
        </label>
        {condition === "fitness" && <label className="grid gap-1">Enerji eşiği (%)
          <input className={control} type="number" min={1} max={100} value={threshold || ""}
            onChange={(event) => setThreshold(Number(event.target.value))} />
        </label>}
      </div>
      <button type="button" className={control}
        disabled={!outgoing || !incoming || plan.length >= 5 || !Number.isInteger(minute) || minute < 1 || minute > 90 ||
          (condition === "fitness" && (!Number.isInteger(threshold) || threshold < 1 || threshold > 100))}
        onClick={() => {
          const trigger = condition === "fitness" ? { condition, threshold } : { condition };
          onChange({ ...tactic, substitutionPlan: [...plan, { outgoingId, incomingId, minute, ...trigger }] });
        }}>Kural ekle</button>
    </section>
  );
}

export function TacticsScreen({ remote }: { remote: { players: Player[]; tactic: Tactic } | null }) {
  if (remote) return <TacticEditor key={remote.tactic.clubId} players={remote.players} initial={remote.tactic} />;
  return <LocalTacticsScreen />;
}

function LocalTacticsScreen() {
  const [session, setSession] = useState<{ club: SavedClub; tactic: Tactic } | null>();
  useEffect(() => {
    const club = loadClub();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan ilk yükleme
    setSession(club ? { club, tactic: loadTactic(club) ?? createTactic(club.id) } : null);
  }, []);

  if (session === undefined) return <p role="status">Taktik yükleniyor…</p>;
  if (!session) return (
    <section className={panel}>
      <h1 className="font-display text-3xl font-extrabold italic">Taktik</h1>
      <p>Taktik hazırlamak için önce kulübünü kur.</p>
      <Link className="inline-block rounded-lg bg-brand-lime px-4 py-3 font-bold text-brand-charcoal" href="/kulup-kur">Kulübünü kur</Link>
    </section>
  );
  return <TacticEditor players={session.club.players} initial={session.tactic} localClub={session.club} />;
}

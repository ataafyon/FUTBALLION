"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { canPlaySlot, isAvailable, naturalRole } from "@futballion/bot-manager";
import { FORMATIONS, ROLE_LABELS, roleFit, type Player, type SubstitutionRule, type Tactic } from "@futballion/shared";
import { useToast } from "../notifications/ToastProvider";
import { loadClub, type SavedClub } from "../team-builder/lib/storage";
import { fullName } from "../squad/lib/squad";
import { saveRemoteTactic } from "./lib/actions";
import { INSTRUCTIONS, instructionKeys, isInstructionValue } from "./lib/instructions";
import { assignStarter, autoLineup, changeFormation, createTactic, getSlots, MAX_SUBSTITUTES, pitchCoverage, reconcileSubstitutionPlan, toggleSubstitute } from "./lib/lineup";
import { loadTactic, saveTactic } from "./lib/storage";

const control = "min-h-11 rounded-lg border border-brand-green bg-brand-charcoal px-3 text-brand-silver";
const panel = "min-w-0 space-y-3 rounded-xl border border-brand-green bg-brand-deep p-4";
function fitColor(fit: number) {
  return fit >= 95 ? "text-brand-lime" : fit >= 75 ? "text-brand-gold" : "text-brand-silver underline";
}

function Pitch({ tactic, players, selected, onSelect, showCoverage }: {
  tactic: Tactic; players: Player[]; selected: number; showCoverage: boolean; onSelect: (index: number) => void;
}) {
  return (
    <div className="relative mx-auto aspect-[4/5] w-full max-w-md rounded-xl bg-brand-deep">
      {showCoverage && (
        <div aria-label="Bölge kapsamı" className="absolute inset-0 grid grid-cols-5 grid-rows-6 overflow-hidden rounded-xl">
          {pitchCoverage(tactic).map(({ zone, coverage }) => (
            <div key={zone.band * 5 + zone.lane} role="img"
              aria-label={"Şerit " + (zone.band + 1) + ", koridor " + (zone.lane + 1) + (coverage ? ": kapsanıyor" : ": boş")}
              className={"border border-brand-silver/20 " + (coverage === 0 ? "bg-brand-charcoal" : coverage < 1 ? "bg-brand-green/40" : "bg-brand-green")} />
          ))}
        </div>
      )}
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
        const fit = player && Math.round(roleFit(naturalRole(player), slot) * 100);
        return (
          <button key={index} type="button" onClick={() => onSelect(index)} aria-pressed={index === selected}
            aria-label={`${index + 1}. yuva, ${ROLE_LABELS[role]}: ${player ? fullName(player) : "Boş"}${fit !== undefined ? ", uyum %" + fit : ""}`}
            className={`absolute min-h-11 w-[19%] max-w-20 -translate-x-1/2 -translate-y-1/2 rounded-lg border px-1 text-xs font-semibold ${index === selected ? "border-brand-lime bg-brand-lime text-brand-charcoal" : "border-brand-green bg-brand-charcoal text-brand-silver"}`}
            title={ROLE_LABELS[role]} style={{ left: `${x}%`, top: `${y}%` }}>
            <span className="block truncate">{ROLE_LABELS[role]}</span>
            <span className="block truncate">{player ? player.lastName : "Boş"}</span>
            {fit !== undefined && (
              <span className={"rounded bg-brand-charcoal px-1 " + fitColor(fit)}>%{fit}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function TacticEditor({ players, initial, localClub }: { players: Player[]; initial: Tactic; localClub?: SavedClub }) {
  const [tactic, setTactic] = useState(initial);
  const [selected, setSelected] = useState(0);
  const [showCoverage, setShowCoverage] = useState(false);
  const [isSaving, startSaving] = useTransition();
  const toast = useToast();
  const slot = getSlots(tactic.formation)[selected];
  const starter = players.find((p) => p.id === tactic.startingEleven[selected]);
  const starterFit = starter && Math.round(roleFit(naturalRole(starter), slot) * 100);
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
    startSaving(async () => {
      try {
        const { error } = await saveRemoteTactic(tactic);
        if (error) toast.error(error);
        else toast.success("Taktik kaydedildi.");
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
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className={panel}>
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
            <button type="button" className={control} onClick={() => update(autoLineup(tactic, players))}>Otomatik diz</button>
          </div>
          <h2 className="font-display text-xl font-bold">İlk 11</h2>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showCoverage} className="accent-brand-lime"
              onChange={(event) => setShowCoverage(event.target.checked)} />
            Bölge kapsamasını göster
          </label>
          {showCoverage && <p className="text-xs">Koyu hücreler boş. Yeşil koyulaştıkça kapsama azalır.</p>}
          <Pitch showCoverage={showCoverage} tactic={tactic} players={players} selected={selected} onSelect={setSelected} />
          <label className="grid gap-1">
            {selected + 1}. yuva · {ROLE_LABELS[slot.role]}
            <select className={`${control} w-full`} value={tactic.startingEleven[selected]}
              onChange={(event) => update(assignStarter(tactic, selected, event.target.value, players))}>
              <option value="">Boş bırak</option>
              {players.filter((p) => p.id === starter?.id || (isAvailable(p) && canPlaySlot(p, slot.role))).map((p) => <option key={p.id} value={p.id}>#{p.shirtNumber} {fullName(p)} · {ROLE_LABELS[naturalRole(p)]}</option>)}
            </select>
          </label>
          {starter && starterFit !== undefined && (
            <p role="status" className="text-sm font-semibold">{fullName(starter)} · Asıl rolü {ROLE_LABELS[naturalRole(starter)]} · <span className={fitColor(starterFit)}>Uyum %{starterFit}</span></p>
          )}
        </div>
        <div className="space-y-4">
          <section className={panel}>
            <h2 className="font-display text-xl font-bold">Yedekler · {tactic.substitutes.length}/{MAX_SUBSTITUTES}</h2>
            <ul className="space-y-2">
              {tactic.substitutes.map((id) => {
                const player = players.find((p) => p.id === id);
                return player && (
                  <li key={id} className="flex items-center justify-between gap-2">
                    <span>#{player.shirtNumber} {fullName(player)}</span>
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
                {benchOptions.map((p) => <option key={p.id} value={p.id}>#{p.shirtNumber} {fullName(p)} · {ROLE_LABELS[naturalRole(p)]}</option>)}
              </select>
            </label>
          </section>
          <SubstitutionPlan tactic={tactic} players={players} onChange={update} />
          <section className={panel}>
            <h2 className="font-display text-xl font-bold">Takım talimatları</h2>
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
      <h2 className="font-display text-xl font-bold">Değişiklik planı · {plan.length}/5</h2>
      <p className="text-sm">Devre arası değişikliği için 46. dakikayı seç.</p>
      <ol className="space-y-2">
        {plan.map((rule, index) => (
          <li key={index} className="flex items-center justify-between gap-2 text-sm">
            <span>{rule.minute}′ · {name(rule.outgoingId)} → {name(rule.incomingId)}
              {rule.condition === "leading" && " · Öndeysek"}
              {rule.condition === "fitness" && ` · Kondisyon %${rule.threshold} altındaysa`}
            </span>
            <button type="button" className={control} onClick={() =>
              onChange({ ...tactic, substitutionPlan: plan.filter((_, i) => i !== index) })}>Sil</button>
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
            <option value="fitness">Kondisyon eşik altındaysa</option>
          </select>
        </label>
        <label className="grid gap-1">{condition === "minute" ? "Dakika" : "Bu dakikadan itibaren"}
          <input className={control} type="number" min={1} max={90} value={minute || ""}
            onChange={(event) => setMinute(Number(event.target.value))} />
        </label>
        {condition === "fitness" && <label className="grid gap-1">Kondisyon eşiği (%)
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

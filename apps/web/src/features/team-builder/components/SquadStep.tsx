"use client";

import {
  PLAYER_MAX_AGE,
  PLAYER_MIN_AGE,
  POSITION_LABELS,
  POSITIONS,
  SQUAD_SIZE_AT_CREATION,
  STARTING_ATTRIBUTE,
  type Position,
} from "@futballion/shared";
import { randomAppearance } from "../lib/quick-fill";
import { countByPosition, nextFreeShirtNumber, PERSON_NAME_MAX, SHIRT_MAX, SHIRT_MIN } from "../lib/rules";
import type { PlayerDraft, ValidationIssue } from "../lib/types";

const inputClass =
  "w-full min-w-0 rounded-md border border-brand-green/60 bg-brand-charcoal px-2 py-1.5 text-sm text-white outline-none focus:border-brand-lime";

function toInt(value: string): number {
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? 0 : n;
}

export function SquadStep({
  players,
  issues,
  onChange,
  onQuickFill,
}: {
  players: PlayerDraft[];
  issues: ValidationIssue[];
  onChange: (players: PlayerDraft[]) => void;
  onQuickFill: () => void;
}) {
  const counts = countByPosition(players);
  const full = players.length >= SQUAD_SIZE_AT_CREATION;
  const squadIssues = issues.filter((i) => i.field === "squad");

  function update(key: string, patch: Partial<PlayerDraft>) {
    onChange(players.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  }

  function addPlayer(position: Position) {
    if (full) return;
    onChange([
      ...players,
      {
        key: crypto.randomUUID(),
        firstName: "",
        lastName: "",
        position,
        age: 22,
        shirtNumber: nextFreeShirtNumber(players),
        appearance: randomAppearance(Math.random),
      },
    ]);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <p
          className={`font-display text-3xl font-extrabold italic ${
            players.length === SQUAD_SIZE_AT_CREATION ? "text-brand-lime" : "text-white"
          }`}
        >
          {players.length} / {SQUAD_SIZE_AT_CREATION}
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          {POSITIONS.map((pos) => (
            <span key={pos} className="rounded-md border border-brand-green/60 px-2 py-1 text-brand-silver">
              {POSITION_LABELS[pos]}: <b className="text-white">{counts[pos]}</b>
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={onQuickFill}
          className="ml-auto rounded-lg border border-brand-lime/60 px-4 py-2 text-sm font-semibold text-brand-lime hover:bg-brand-lime/10"
        >
          Hızlı doldur
        </button>
      </div>

      <p className="rounded-lg border border-brand-gold/40 bg-brand-gold/5 px-4 py-2 text-sm text-brand-silver">
        Tüm oyuncuların tüm özellikleri <b className="text-brand-gold">{STARTING_ATTRIBUTE}/100</b> ile başlar. Herkes eşit
        başlar; fark yönetimle oluşur. Mevki ve yaş kulüp kurulduktan sonra değiştirilemez.
      </p>

      {squadIssues.map((i) => (
        <p key={i.message} className="text-sm text-red-400">
          {i.message}
        </p>
      ))}

      <ul className="space-y-2">
        {players.map((p) => {
          const errors = issues.filter((i) => i.field === `player:${p.key}`);
          return (
            <li
              key={p.key}
              className={`rounded-lg border p-2 ${errors.length ? "border-red-500/60" : "border-brand-green/40"} bg-brand-deep/30`}
            >
              <div className="grid grid-cols-[3.5rem_1fr_1fr] gap-2 sm:grid-cols-[3.5rem_1fr_1fr_8rem_4.5rem_2.5rem]">
                <input
                  aria-label="Forma no"
                  type="number"
                  min={SHIRT_MIN}
                  max={SHIRT_MAX}
                  value={p.shirtNumber}
                  onChange={(e) => update(p.key, { shirtNumber: toInt(e.target.value) })}
                  className={`${inputClass} text-center font-mono`}
                />
                <input
                  aria-label="İsim"
                  placeholder="İsim"
                  maxLength={PERSON_NAME_MAX}
                  value={p.firstName}
                  onChange={(e) => update(p.key, { firstName: e.target.value })}
                  className={inputClass}
                />
                <input
                  aria-label="Soyisim"
                  placeholder="Soyisim"
                  maxLength={PERSON_NAME_MAX}
                  value={p.lastName}
                  onChange={(e) => update(p.key, { lastName: e.target.value })}
                  className={inputClass}
                />
                <select
                  aria-label="Mevki"
                  value={p.position}
                  onChange={(e) => update(p.key, { position: e.target.value as Position })}
                  className={`${inputClass} col-span-2 sm:col-span-1`}
                >
                  {POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {POSITION_LABELS[pos]}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Yaş"
                  type="number"
                  min={PLAYER_MIN_AGE}
                  max={PLAYER_MAX_AGE}
                  value={p.age}
                  onChange={(e) => update(p.key, { age: toInt(e.target.value) })}
                  className={`${inputClass} text-center`}
                />
                <button
                  type="button"
                  aria-label={`${p.firstName || "Oyuncuyu"} sil`}
                  onClick={() => onChange(players.filter((x) => x.key !== p.key))}
                  className="col-span-3 rounded-md border border-red-500/40 py-1 text-sm text-red-300 hover:bg-red-500/10 sm:col-span-1"
                >
                  ✕
                </button>
              </div>
              {errors.length > 0 && <p className="mt-1 text-xs text-red-400">{errors.map((e) => e.message).join(" ")}</p>}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-brand-silver">Oyuncu ekle:</span>
        {POSITIONS.map((pos) => (
          <button
            key={pos}
            type="button"
            disabled={full}
            onClick={() => addPlayer(pos)}
            className="rounded-lg border border-brand-green px-3 py-1.5 text-sm text-white hover:border-brand-lime disabled:cursor-not-allowed disabled:opacity-40"
          >
            + {POSITION_LABELS[pos]}
          </button>
        ))}
        {full && <span className="text-xs text-brand-silver/60">Kadro dolu ({SQUAD_SIZE_AT_CREATION}).</span>}
      </div>
    </div>
  );
}

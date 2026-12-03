"use client";

import { ratingFromAttributes } from "@futballion/engine";
import { ROLE_LABELS, ROLES, type Player, type Role } from "@futballion/shared";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useSeason } from "../season/useSeason";
import type { LocalSeason } from "../season/lib/types";
import { filterByRole, fullName, getPlayerRole } from "../squad/lib/squad";
import { compareAttributes, formatDifference, radarPoints } from "./lib/compare";

const panel = "rounded-2xl border border-brand-green/60 bg-brand-deep/40 p-4";
const select = "mt-1 w-full rounded-lg border border-brand-green bg-brand-charcoal px-3 py-2 focus-visible:outline-brand-lime";
const playerTone = { a: "text-brand-lime", b: "text-brand-silver" };
const playerLabel = { a: "Birinci oyuncu", b: "İkinci oyuncu" };
type Side = keyof typeof playerLabel;

function PlayerPicker({ side, playerId, season }: {
  side: Side;
  playerId: string | null;
  season: LocalSeason;
}) {
  const [draftClub, setDraftClub] = useState("");
  const [role, setRole] = useState<Role | "ALL">("ALL");
  const club = season.clubs.find(({ id }) => season.players[id]?.some((p) => p.id === playerId));
  const clubId = club?.id ?? draftClub;
  const squad = season.players[clubId] ?? [];
  const player = club && squad.find((p) => p.id === playerId);
  const activeRole = player && role !== "ALL" && getPlayerRole(player) !== role ? "ALL" : role;
  const visible = filterByRole(squad, activeRole);

  function updatePlayer(id: string) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set(side, id);
    else url.searchParams.delete(side);
    window.history.pushState(null, "", url);
  }

  return (
    <fieldset className={`${panel} min-w-0 space-y-3`}>
      <legend className={`px-2 font-display font-bold ${playerTone[side]}`}>{playerLabel[side]}</legend>
      <label className="block text-sm">
        Kulüp
        <select className={select} value={clubId} onChange={(event) => {
          setDraftClub(event.target.value);
          setRole("ALL");
          if (playerId) updatePlayer("");
        }}>
          <option value="">Kulüp seç</option>
          {season.clubs.map(({ id, name, isUser }) => (
            <option key={id} value={id}>{name}{isUser ? " (kulübün)" : ""}</option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Oyuncu rolü
        <select
          className={select}
          value={activeRole}
          disabled={!clubId}
          onChange={(event) => {
            const nextRole = event.target.value as Role | "ALL";
            setRole(nextRole);
            if (player && nextRole !== "ALL" && getPlayerRole(player) !== nextRole) {
              setDraftClub(clubId);
              updatePlayer("");
            }
          }}
        >
          <option value="ALL">Tüm roller</option>
          {ROLES.map((option) => <option key={option} value={option}>{ROLE_LABELS[option]}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        Oyuncu
        <select
          className={`${select} disabled:opacity-60`}
          value={player ? player.id : ""}
          disabled={visible.length === 0}
          onChange={(event) => {
            setDraftClub(clubId);
            updatePlayer(event.target.value);
          }}
        >
          <option value="">{clubId && visible.length === 0 ? "Bu rolde oyuncu yok" : "Oyuncu seç"}</option>
          {visible.map((p) => (
            <option key={p.id} value={p.id}>{p.shirtNumber} · {fullName(p)} · {ROLE_LABELS[getPlayerRole(p)]}</option>
          ))}
        </select>
      </label>
      {playerId && !player && <p role="status" className="text-sm">Bağlantıdaki oyuncu bu ligde bulunamadı.</p>}
      {player && (
        <dl className="grid grid-cols-3 gap-2 border-t border-brand-green/60 pt-3 text-sm">
          <div><dt>Genel güç</dt><dd className={`text-lg font-bold ${playerTone[side]}`}>{ratingFromAttributes(player.position, player.attributes)}</dd></div>
          <div><dt>Yaş</dt><dd className="text-lg font-bold">{player.age}</dd></div>
          <div><dt>Enerji</dt><dd className="text-lg font-bold">%{Math.round(player.condition)}</dd></div>
        </dl>
      )}
    </fieldset>
  );
}

type Groups = ReturnType<typeof compareAttributes>;
const radarCenter = 150;
const radarRadius = 94;

function polygon(values: readonly number[], radius = radarRadius) {
  return radarPoints(values, radarCenter, radius).map(({ x, y }) => `${x},${y}`).join(" ");
}

function Radar({ groups, a, b }: { groups: Groups; a: Player; b: Player }) {
  const maximums = groups.map(() => 100);
  const axes = radarPoints(maximums, radarCenter, radarRadius);
  const labels = radarPoints(maximums, radarCenter, radarRadius + 23);

  return (
    <figure className={panel}>
      <figcaption className="font-display text-lg font-bold">Özellik radarı</figcaption>
      <svg viewBox="0 18 300 256" className="mx-auto block w-full max-w-sm" role="img" aria-label="Beş özellik grubunun ortalamalarını gösteren radar grafiği">
        {[25, 50, 75, 100].map((value) => (
          <polygon key={value} points={polygon(groups.map(() => value))} className="fill-none stroke-brand-green" />
        ))}
        {axes.map(({ x, y }, index) => (
          <line key={groups[index].label} x1={radarCenter} y1={radarCenter} x2={x} y2={y} className="stroke-brand-green" />
        ))}
        <polygon points={polygon(groups.map(({ averageA }) => averageA))} className="fill-brand-lime/15 stroke-brand-lime" strokeWidth="3" />
        <polygon points={polygon(groups.map(({ averageB }) => averageB))} className="fill-brand-silver/10 stroke-brand-silver" strokeWidth="2" strokeDasharray="5 4" />
        {labels.map(({ x, y }, index) => (
          <text key={groups[index].label} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="fill-brand-silver text-xs">
            {groups[index].label}
          </text>
        ))}
      </svg>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        <span className={playerTone.a}>━ {fullName(a)}</span>
        <span className={playerTone.b}>┄ {fullName(b)}</span>
      </div>
    </figure>
  );
}

const averageFormat = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

function Comparison({ a, b }: { a: Player; b: Player }) {
  const groups = compareAttributes(a.attributes, b.attributes);

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Radar groups={groups} a={a} b={b} />
        <section className={panel}>
          <h2 className="font-display text-lg font-bold">Grup özeti</h2>
          <ul className="mt-3 divide-y divide-brand-green/50 text-sm">
            {groups.map(({ label, averageA, averageB, leader }) => (
              <li key={label} className="grid grid-cols-[1fr_auto] gap-x-2 py-2">
                <span className="font-semibold">{label}</span>
                <span className="tabular-nums"><span className={playerTone.a}>{averageFormat.format(averageA)}</span> / {averageFormat.format(averageB)}</span>
                <span className={`col-span-2 break-words ${leader ? playerTone[leader] : playerTone.b}`}>
                  {leader ? `${fullName(leader === "a" ? a : b)} önde` : "Eşit"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className={panel}>
        <h2 className="font-display text-lg font-bold">Özellikler</h2>
        <p className="mt-1 text-sm">Fark, birinci oyuncunun puanından ikinci oyuncunun puanı çıkarılarak hesaplanır.</p>
        <div className="mt-4 grid grid-cols-[1fr_3rem_1fr] gap-2 text-center text-xs font-semibold sm:text-sm">
          <span className={`break-words ${playerTone.a}`}>{fullName(a)}</span>
          <span>Fark</span>
          <span className="break-words">{fullName(b)}</span>
        </div>
        {groups.map(({ label, rows }) => (
          <div key={label} className="mt-4 border-t border-brand-green/60 pt-3">
            <h3 className="font-display font-bold">{label}</h3>
            <ul className="space-y-3 py-2">
              {rows.map((row) => (
                <li key={row.key}>
                  <div className="mb-1 text-center text-xs">{row.label}</div>
                  <div className="grid grid-cols-[1fr_3rem_1fr] items-center gap-2 text-sm tabular-nums">
                    <div className="flex items-center gap-2 text-brand-lime">
                      <span>{row.shownA}</span>
                      <div aria-hidden="true" className="flex h-2 flex-1 justify-end overflow-hidden rounded-full bg-brand-charcoal">
                        <span className="rounded-full bg-brand-lime" style={{ width: `${row.a}%` }} />
                      </div>
                    </div>
                    <span className="text-center font-semibold">{formatDifference(row.difference)}</span>
                    <div className="flex items-center gap-2">
                      <div aria-hidden="true" className="flex h-2 flex-1 overflow-hidden rounded-full bg-brand-charcoal">
                        <span className="rounded-full bg-brand-silver" style={{ width: `${row.b}%` }} />
                      </div>
                      <span>{row.shownB}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </>
  );
}

export function CompareScreen() {
  const params = useSearchParams();
  const { season, loading } = useSeason();

  if (loading) return <p role="status">Oyuncular yükleniyor…</p>;
  if (!season) {
    return (
      <div className={panel}>
        <p>Oyuncuları karşılaştırmak için önce kulübünü kur.</p>
        <Link href="/kulup-kur" className="mt-3 inline-block rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal">Kulübünü kur</Link>
      </div>
    );
  }

  const idA = params.get("a");
  const idB = params.get("b");
  const players = Object.values(season.players).flat();
  const a = players.find((player) => player.id === idA);
  const b = players.find((player) => player.id === idB);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <PlayerPicker side="a" playerId={idA} season={season} />
        <PlayerPicker side="b" playerId={idB} season={season} />
      </div>
      {a && b ? <Comparison a={a} b={b} /> : <p>Karşılaştırmak için iki oyuncu seç.</p>}
    </>
  );
}

"use client";

import { LoadingStatus } from "@/features/season/LoadingStatus";
import { EnergyValue } from "./EnergyValue";

import {
  ATTRIBUTE_GROUPS,
  ATTRIBUTE_LABELS,
  ROLE_LABELS,
  ROLES,
  type AttributeGroup,
  type KitColors,
  type Player,
  type Position,
  type Role,
} from "@futballion/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PlayerAvatar } from "@/features/avatar/PlayerAvatar";
import { DEFAULT_EXTRAS, loadAvatarStore, resolveExtras, type AvatarExtras } from "@/features/avatar/lib/extras";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import { loadClub, loadDraft, type SavedClub } from "@/features/team-builder/lib/storage";
import type { SquadClub } from "./lib/load-remote-squad";
import { averageAge, countByRole, filterByRole, formatAverageAge, fullName, getPlayerRole, groupAverages, playerPageHref, shownAttribute, SORT_LABELS, sortPlayers, type SortKey } from "./lib/squad";

const POSITION_BADGE: Record<Position, string> = {
  GK: "bg-brand-charcoal text-brand-silver border-brand-green/60",
  DF: "bg-brand-green/20 text-brand-silver border-brand-green/60",
  MF: "bg-brand-deep text-brand-lime border-brand-lime/40",
  FW: "bg-brand-lime/15 text-brand-lime border-brand-lime/60",
};

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-28 shrink-0 text-brand-silver/80">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand-charcoal" role="meter" aria-label={label} aria-valuenow={shownAttribute(value)} aria-valuemin={1} aria-valuemax={100}>
        <div className="h-full rounded-full bg-brand-lime" style={{ width: `${value}%` }} />
      </div>
      <span className="w-7 text-right font-mono text-brand-silver">{shownAttribute(value)}</span>
    </div>
  );
}

function PlayerDetail({ player }: { player: Player }) {
  const averages = groupAverages(player.attributes);
  return (
    <div className="grid gap-4 border-t border-brand-green/30 p-4 sm:grid-cols-2 lg:grid-cols-3">
      {(Object.keys(ATTRIBUTE_GROUPS) as AttributeGroup[]).map((group) => (
        <div key={group} className="space-y-1.5">
          <p className="flex justify-between font-display text-sm font-bold italic text-brand-silver">
            {ATTRIBUTE_GROUPS[group].label}
            <span className="text-brand-lime">{averages[group]}</span>
          </p>
          {ATTRIBUTE_GROUPS[group].attributes.map((key) => (
            <Bar key={key} label={ATTRIBUTE_LABELS[key]} value={player.attributes[key]} />
          ))}
        </div>
      ))}
    </div>
  );
}

function PlayerRow({
  player,
  open,
  onToggle,
  kit,
  extras,
  showStatus,
}: {
  player: Player;
  open: boolean;
  onToggle: () => void;
  kit: KitColors;
  extras: AvatarExtras;
  showStatus: boolean;
}) {
  return (
    <li className={`overflow-hidden rounded-xl border ${open ? "border-brand-lime/50" : "border-brand-green/40"} bg-brand-deep/30`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="grid w-full grid-cols-[2.25rem_2rem_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 text-left hover:bg-brand-deep/60 sm:grid-cols-[2.25rem_2.5rem_minmax(0,1fr)_4rem_9rem_1.5rem]"
      >
        <span className="overflow-hidden rounded-md bg-brand-charcoal">
          <PlayerAvatar appearance={player.appearance} kit={kit} photo={extras.photo} variant="head" size={36} label={`${fullName(player)} avatarı`} />
        </span>
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-brand-green bg-brand-deep font-display text-lg font-extrabold tabular-nums text-brand-silver">{player.shirtNumber}</span>
        <span className="min-w-0">
          <span className="block truncate text-brand-silver">{fullName(player)}</span>
          <span className={`inline-block rounded-md border px-1.5 py-0.5 text-xs font-bold ${POSITION_BADGE[player.position]}`}>
            {ROLE_LABELS[getPlayerRole(player)]}
          </span>
        </span>
        <span className="text-sm text-brand-silver sm:text-center">{player.age} yaş
          <span className="block text-xs sm:hidden"><EnergyValue condition={player.condition} /></span>
        </span>
        <span className="hidden text-xs sm:block"><EnergyValue condition={player.condition} /></span>
        <span className={`hidden text-brand-silver transition-transform sm:block ${open ? "rotate-180" : ""}`} aria-hidden>
          ▾
        </span>
      </button>
      {showStatus && (
        <dl className="flex flex-wrap gap-x-4 gap-y-1 px-3 pb-2 text-xs text-brand-silver">
          <div className="flex gap-1">
            <dt>Moral</dt>
            <dd>%{player.morale}</dd>
          </div>
          <div className="flex gap-1">
            <dt>Sakatlık</dt>
            <dd>{player.injury ? `${player.injury.matchesRemaining} maç` : "Yok"}</dd>
          </div>
          <div className="flex gap-1">
            <dt>Ceza</dt>
            <dd>{player.suspensionMatches > 0 ? `${player.suspensionMatches} maç` : "Yok"}</dd>
          </div>
        </dl>
      )}
      {open && (
        <div className="flex flex-col items-center gap-2 border-t border-brand-green/30 sm:flex-row sm:items-start">
          <div className="pt-4 sm:pl-4">
            <PlayerAvatar
              appearance={player.appearance}
              kit={kit}
              shoe={extras.shoe}
              photo={extras.photo}
              shirtNumber={player.shirtNumber}
              size={150}
              label={`${fullName(player)} avatarı`}
            />
          </div>
          <div className="min-w-0 flex-1 [&>div]:border-t-0">
            <PlayerDetail player={player} />
            <Link
              href={playerPageHref(player.id)}
              className="m-3 inline-block rounded-lg border border-brand-green px-3 py-2 text-sm hover:border-brand-lime hover:text-brand-lime"
            >
              Oyuncu sayfası<span aria-hidden="true"> →</span>
            </Link>
          </div>
        </div>
      )}
    </li>
  );
}

export function SquadScreen({ remoteClub = null }: { remoteClub?: SquadClub | null }) {
  const [localClub, setLocalClub] = useState<SavedClub | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [role, setRole] = useState<Role | "ALL">("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("role");
  const [openId, setOpenId] = useState<string | null>(null);

  const [avatarStore, setAvatarStore] = useState<ReturnType<typeof loadAvatarStore>>({});
  const [draftKeys, setDraftKeys] = useState<string[]>([]);

  useEffect(() => {
    if (remoteClub) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan tek seferlik yükleme
    setLocalClub(loadClub());
    setAvatarStore(loadAvatarStore());
    setDraftKeys(loadDraft()?.players?.map((p) => p.key) ?? []);
    setLoaded(true);
  }, [remoteClub]);

  if (!remoteClub && !loaded) return <LoadingStatus label="Kadro" />;

  const club = remoteClub ?? localClub;
  if (!club) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-12 text-center">
        <h1 className="font-display text-3xl font-extrabold italic text-brand-silver">Kadro</h1>
        <p className="mt-3 text-brand-silver">Kadron henüz yok. Önce kulübünü kur ve 25 oyuncunu oluştur.</p>
        <Link
          href="/kulup-kur"
          className="mt-6 inline-block -skew-x-6 rounded-lg bg-brand-lime px-8 py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal"
        >
          Kulübünü kur
        </Link>
      </section>
    );
  }

  const counts = countByRole(club.players.map((player) => ({ role: getPlayerRole(player) })));
  const visible = sortPlayers(filterByRole(club.players, role), sortKey, sortKey === "condition");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <ClubCrest crest={club.crest} name={club.name} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-3xl font-extrabold italic text-brand-silver">{club.name}</h1>
          <p className="text-sm text-brand-silver">
            Ortalama yaş <strong className="font-display text-lg font-extrabold tabular-nums">{formatAverageAge(averageAge(club.players))}</strong>
          </p>
        </div>
      </header>

      <section className="rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm space-y-3">
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Oyuncular</h2>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-brand-silver">
            Rol
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as Role | "ALL")}
              className="min-w-0 rounded-md border border-brand-green/60 bg-brand-charcoal px-2 py-1.5 focus:border-brand-lime"
            >
              <option value="ALL">Tüm roller ({club.players.length})</option>
              {ROLES.map((option) => (
                <option key={option} value={option}>{ROLE_LABELS[option]} ({counts[option]})</option>
              ))}
            </select>
          </label>
          <label className="ml-auto flex items-center gap-2 text-sm text-brand-silver">
            Sırala
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="rounded-md border border-brand-green/60 bg-brand-charcoal px-2 py-1.5 text-brand-silver outline-none focus:border-brand-lime"
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                <option key={k} value={k}>
                  {SORT_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <ul className="space-y-2">
          {visible.map((p) => (
            <PlayerRow
              key={p.id}
              player={p}
              open={openId === p.id}
              onToggle={() => setOpenId(openId === p.id ? null : p.id)}
              kit={club.kits.home}
              extras={remoteClub ? DEFAULT_EXTRAS : resolveExtras(avatarStore, p.id, draftKeys)}
              showStatus={remoteClub !== null}
            />
          ))}
        </ul>
        {role !== "ALL" && visible.length === 0 && club.players.length > 0 && (
          <p className="text-center text-brand-silver">Bu rolde oyuncu yok.</p>
        )}
        {remoteClub && club.players.length === 0 && (
          <p className="text-center text-brand-silver">Kadronuzda henüz oyuncu yok.</p>
        )}
      </section>
    </div>
  );
}

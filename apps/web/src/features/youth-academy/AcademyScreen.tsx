"use client";

import { formatTrainingHours, youthAttributeValue, youthTrainingHours, YOUTH_PLAYER_AGE } from "@futballion/facilities";
import { ROLE_LABELS, ROLES, SQUAD_MAX_IN_SEASON, type Role } from "@futballion/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { startYouthTraining } from "./lib/actions";
import type { AcademyState, AcademyTraining } from "./lib/load-academy";

const field = "w-full rounded-lg border border-brand-green bg-brand-charcoal p-2 text-brand-silver";
const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul",
});

function remaining(ms: number) {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  return [days ? `${days} gün` : "", hours ? `${hours} saat` : "", `${minutes % 60} dk`].filter(Boolean).join(" ");
}

function Active({ training, offsetMs }: { training: AcademyTraining; offsetMs: number }) {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now() + offsetMs);
  const left = Date.parse(training.completesAt) - now;
  const expired = left <= 0;
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now() + offsetMs), 30_000);
    return () => window.clearInterval(timer);
  }, [offsetMs]);
  useEffect(() => {
    if (!expired) return;
    // Zamanlayıcı her dakika tamamlar; kadroya katılınca sayfa yenilenir.
    // Kalan süre her 30 sn değiştiği için yalnızca "süre doldu" bilgisine bağlıdır.
    const timer = window.setInterval(() => router.refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [expired, router]);

  return (
    <section aria-label="Yetişen oyuncu" className="space-y-1 rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
      <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Yetişen oyuncu</h2>
      <p>Rol: {ROLE_LABELS[training.role]} · Yaş {YOUTH_PLAYER_AGE} · Tüm özellikler {training.attributeValue}</p>
      <p>Başlama seviyesi {training.level} · Bitiş {dateFormat.format(new Date(training.completesAt))}</p>
      <p role="status">{left > 0 ? `Kalan süre ${remaining(left)}` : "Süre doldu. Oyuncu kadroya katılıyor."}</p>
    </section>
  );
}

export function AcademyScreen({ academy }: { academy: AcademyState | null }) {
  const router = useRouter();
  const [role, setRole] = useState<Role | "">("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [offsetMs] = useState(() => academy ? Date.parse(academy.serverNow) - Date.now() : 0);

  if (!academy) {
    return (
      <section className="mx-auto max-w-3xl space-y-3 text-brand-silver">
        <h1 className="font-display text-3xl font-extrabold italic">Gençlik akademisi</h1>
        <p>Akademi için bir dünyaya katıl.</p>
        <Link className="text-brand-lime underline" href="/dunya">Dünyalar</Link>
      </section>
    );
  }

  const hours = youthTrainingHours(academy.level);
  const value = youthAttributeValue(academy.level);
  const squadFull = academy.squadSize >= SQUAD_MAX_IN_SEASON;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!role || pending) return;
    startTransition(async () => {
      const result = await startYouthTraining(academy!.clubId, role);
      setMessage(result.ok ? "Yetiştirme başladı." : result.error);
      if (result.ok) router.refresh();
    });
  }

  return (
    <section className="mx-auto max-w-3xl space-y-4 text-brand-silver">
      <header>
        <h1 className="font-display text-3xl font-extrabold italic">Gençlik akademisi</h1>
        <p className="mt-1 text-sm">Seviye <strong className="font-display text-lg font-extrabold tabular-nums">{academy.level}</strong> · Kadro <strong className="font-display text-lg font-extrabold tabular-nums">{academy.squadSize}/{SQUAD_MAX_IN_SEASON}</strong></p>
      </header>

      {academy.active ? <Active training={academy.active} offsetMs={offsetMs} /> : (
        <form onSubmit={submit} aria-label="Oyuncu yetiştir" className="space-y-3 rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Oyuncu yetiştir</h2>
          <dl className="flex flex-wrap gap-5 text-sm">
            <div><dt>Yetişme süresi</dt><dd className="font-display text-lg font-extrabold tabular-nums">{formatTrainingHours(hours)}</dd></div>
            <div><dt>Yaş</dt><dd className="font-display text-lg font-extrabold tabular-nums">{YOUTH_PLAYER_AGE}</dd></div>
            <div><dt>Tüm özellikler</dt><dd className="font-display text-lg font-extrabold tabular-nums">{value}</dd></div>
          </dl>
          <label className="block text-sm">Rol
            <select className={field} value={role} onChange={(event) => setRole(event.target.value as Role | "")}>
              <option value="">Rol seç</option>
              {ROLES.map((item) => <option key={item} value={item}>{ROLE_LABELS[item]}</option>)}
            </select>
          </label>
          {squadFull && <p className="text-sm">Kadro {SQUAD_MAX_IN_SEASON} oyuncuyla dolu.</p>}
          <button type="submit" disabled={!role || pending || squadFull}
            className="rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal disabled:opacity-50">
            Yetiştir
          </button>
        </form>
      )}
      {message && <p role="alert" className="text-sm">{message}</p>}

      {academy.recent.length > 0 && (
        <section aria-label="Akademiden çıkanlar" className="space-y-2">
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Akademiden çıkanlar</h2>
          <ul className="space-y-1 text-sm">
            {academy.recent.map((item) => (
              <li key={item.id}>
                {item.playerName ?? "Oyuncu"} · {ROLE_LABELS[item.role]} · Güç {item.attributeValue}
              </li>
            ))}
          </ul>
          <Link className="text-sm text-brand-lime underline" href="/kadro">Kadroya git</Link>
        </section>
      )}
    </section>
  );
}

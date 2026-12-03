"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { liveMatchHref } from "../../live-match-data/timing";

const TIME_ZONE = "Europe/Istanbul";
const timeFormat = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
const dayFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: TIME_ZONE });
const dayKey = new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone: TIME_ZONE });

/**
 * Sıradaki maçın saati (ortadaki sütun) ve altındaki tek ana eylem (tam satır).
 * Maça 5 dk kala eylem "Canlı izle" olur (#467 kuralı). Üst ızgaranın içine yerleşir.
 */
export function NextMatchClock({ id, kickoffAt, label, serverNowMs }: {
  id: string; kickoffAt: string; label: string; serverNowMs: number;
}) {
  const [now, setNow] = useState(serverNowMs);
  // Cihaz saati yanlış olabilir; sunucuyla aradaki fark korunur.
  const [offsetMs] = useState(() => serverNowMs - Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() + offsetMs), 15_000);
    return () => clearInterval(timer);
  }, [offsetMs]);

  const kickoff = Date.parse(kickoffAt);
  const live = liveMatchHref(id, kickoff, now);
  const today = dayKey.format(kickoff) === dayKey.format(now);

  return (
    <>
      <div className="col-start-2 row-start-1 flex flex-col items-center gap-1">
        <p className="font-display text-sm font-bold italic">{label}</p>
        <time dateTime={kickoffAt} className="flex flex-col items-center">
          {!today && <span className="font-display text-sm font-bold italic text-brand-silver">{dayFormat.format(kickoff)}</span>}
          <span className="rounded-xl border border-brand-silver/15 bg-brand-charcoal/60 px-3 py-1 font-display text-3xl font-extrabold tabular-nums text-brand-silver shadow-lg sm:px-6 sm:text-5xl">
            {timeFormat.format(kickoff)}
          </span>
        </time>
      </div>
      <Link
        href={live ?? "/taktik"}
        className="col-span-3 row-start-2 flex items-center gap-3 justify-self-center rounded-xl bg-brand-lime px-6 py-3 font-display text-lg font-extrabold italic text-brand-charcoal shadow-[0_0_24px_-4px_var(--color-brand-lime)] hover:brightness-110"
      >
        <svg viewBox="0 0 24 24" aria-hidden className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {live ? <path d="M3 6h18v12H3zM10 9l5 3-5 3z" /> : <path d="M3 14a5 5 0 0 0 10 0v-2h8V8H8a5 5 0 0 0-5 6Zm5 0h.01M15 4l1-2m3 3 2-1" />}
        </svg>
        {live ? "Canlı izle" : "Maça hazırlan"}
      </Link>
    </>
  );
}

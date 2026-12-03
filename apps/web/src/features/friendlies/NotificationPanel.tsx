"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markNotificationsRead, respondFriendly } from "./lib/actions";
import type { GameNotification } from "./lib/load-notifications";
import { homeName, kickoffFormat, STATUS_LABELS } from "./lib/types";

function text(item: GameNotification) {
  const { offer } = item;
  const when = kickoffFormat.format(new Date(offer.kickoffAt));
  if (item.kind === "friendly_accepted") return `${offer.toClub.name} dostluk maçı teklifini kabul etti: ${when}.`;
  if (item.kind === "friendly_declined") return `${offer.toClub.name} dostluk maçı teklifini reddetti.`;
  return `${offer.fromClub.name} dostluk maçı teklif etti: ${when}, ev sahibi ${homeName(offer)}.`;
}

export function NotificationPanel({ unread, items }: { unread: number; items: GameNotification[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) {
      startTransition(async () => {
        await markNotificationsRead();
        router.refresh();
      });
    }
  }

  function respond(offerId: string, accept: boolean) {
    startTransition(async () => {
      const result = await respondFriendly(offerId, accept);
      setMessage(result.ok ? (accept ? "Teklif kabul edildi." : "Teklif reddedildi.") : result.error);
      router.refresh();
    });
  }

  return (
    <div className="relative">
      <button type="button" onClick={toggle} aria-expanded={open}
        aria-label={unread > 0 ? `Bildirimler, ${unread} okunmamış` : "Bildirimler"}
        className="relative rounded-md border border-brand-green bg-brand-charcoal/50 p-1.5 text-brand-silver hover:border-brand-lime hover:text-brand-lime">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4" />
        </svg>
        {unread > 0 && (
          <span aria-hidden className="absolute -right-1.5 -top-1.5 rounded-full bg-brand-lime px-1.5 text-xs font-bold text-brand-charcoal">{unread}</span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label="Bildirimler"
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] space-y-2 rounded-xl border border-brand-green bg-brand-deep p-3 text-sm text-brand-silver shadow-xl">
          {items.length === 0 ? <p>Bildirim yok.</p> : (
            <ul className="space-y-2">
              {items.map((item) => (
                <li key={item.id} className="space-y-1 border-b border-brand-green/30 pb-2 last:border-0">
                  <p className={item.unread ? "font-semibold" : undefined}>{text(item)}</p>
                  {item.kind === "friendly_offer" && (item.offer.status === "pending" ? (
                    <span className="flex gap-2">
                      <button type="button" disabled={pending} onClick={() => respond(item.offer.id, true)}
                        className="rounded-lg bg-brand-lime px-3 py-1 font-bold text-brand-charcoal disabled:opacity-50">Kabul et</button>
                      <button type="button" disabled={pending} onClick={() => respond(item.offer.id, false)}
                        className="rounded-lg border border-brand-green px-3 py-1 font-semibold disabled:opacity-50">Reddet</button>
                    </span>
                  ) : <p className="text-xs">{STATUS_LABELS[item.offer.status]}</p>)}
                </li>
              ))}
            </ul>
          )}
          {message && <p role="status">{message}</p>}
          <Link href="/dostluk" className="block text-brand-lime underline" onClick={() => setOpen(false)}>Dostluk maçları</Link>
        </div>
      )}
    </div>
  );
}

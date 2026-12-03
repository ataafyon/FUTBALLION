"use client";

import { POSITION_LABELS, POSITIONS, ROLE_LABELS, ROLES, roleLine } from "@futballion/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { bidOnListing, cancelListing, listPlayer, type TransferFeedback } from "./lib/actions";
import { filterListings, formatAslan, timeRemaining, type Listing, type TransferMarket } from "./lib/market";

const field = "rounded border border-brand-green bg-brand-charcoal px-2 py-1 text-brand-silver";
const button = "rounded bg-brand-green px-3 py-1 font-semibold disabled:opacity-50";

export function ActionFeedback({ feedback }: { feedback: TransferFeedback }) {
  if (!feedback) return null;
  return "error" in feedback ? <p role="alert">{feedback.error}</p> : <p role="status">{feedback.message}</p>;
}

function TransferForm({ action, children, label, disabled = false, primary = false }: {
  action: (previous: TransferFeedback, form: FormData) => Promise<TransferFeedback>;
  children: ReactNode;
  label: string;
  disabled?: boolean;
  primary?: boolean;
}) {
  const [feedback, submit, pending] = useActionState(action, null);
  return (
    <form action={submit}>
      <fieldset disabled={pending || disabled} className="flex flex-wrap items-center gap-2">
        {children}
        <button className={primary ? "rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal disabled:opacity-50" : button} type="submit">{label}</button>
      </fieldset>
      <ActionFeedback feedback={feedback} />
    </form>
  );
}

function OfferTable({ title, listings, mode, now }: {
  title: string;
  listings: Listing[];
  mode: "market" | "own" | "bids" | "recent";
  now: number;
}) {
  const recent = mode === "recent";
  return (
    <section className="space-y-2 rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
      <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">{title}</h2>
      {listings.length === 0 ? <p>Kayıt yok.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left [&_td]:p-2 [&_th]:p-2" aria-label={title}>
            <thead className="bg-brand-deep">
              <tr>
                <th>Oyuncu</th><th>Rol</th><th>Yaş</th><th>Genel güç</th><th>Forma</th>
                <th>En yüksek teklif</th><th>{recent ? "Sonuç" : "Kalan süre"}</th>
                {!recent && <th>{mode === "bids" ? "Teklifim" : "İşlem"}</th>}
              </tr>
            </thead>
            <tbody>
              {listings.map(({ id, player, startPrice, highest, endsAt, status, myBid, ahead }) => (
                <tr key={id} className="border-t border-brand-green/50">
                  <td>{player.name}</td><td>{ROLE_LABELS[player.role]}</td><td className="font-display text-lg font-extrabold tabular-nums">{player.age}</td>
                  <td className="font-display text-lg font-extrabold tabular-nums">{player.rating}</td><td><span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-brand-green bg-brand-deep font-display text-lg font-extrabold tabular-nums text-brand-silver">{player.shirtNumber}</span></td>
                  <td>{highest === undefined ? <>Teklif yok <small className="block">Başlangıç {formatAslan(startPrice)}</small></> : <strong className="font-display text-lg font-extrabold tabular-nums">{formatAslan(highest)}</strong>}</td>
                  <td className="whitespace-nowrap">{recent ? (status === "sold" ? "Satıldı" : "Satılmadı") : timeRemaining(endsAt, now)}</td>
                  {mode === "market" && <td>
                    <TransferForm action={bidOnListing} label="Teklif ver" disabled={endsAt <= now}>
                      <input type="hidden" name="auction" value={id} />
                      <input className={`${field} w-28`} aria-label={`${player.name} için teklif (AS)`} name="amount" type="number" min="1" step="1" required />
                    </TransferForm>
                  </td>}
                  {mode === "own" && <td>{highest === undefined && (
                    <TransferForm action={cancelListing} label="İlanı kaldır">
                      <input type="hidden" name="auction" value={id} />
                    </TransferForm>
                  )}</td>}
                  {mode === "bids" && <td>{myBid !== undefined && formatAslan(myBid)} · {ahead ? "Öndeyim" : "Geçildim"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const numericFilters = [
  ["minAge", "En az yaş"], ["maxAge", "En çok yaş"],
  ["minPrice", "En düşük fiyat (AS)"], ["maxPrice", "En yüksek fiyat (AS)"],
] as const;
const initialFilters = { position: "", sort: "end", minAge: "", maxAge: "", minPrice: "", maxPrice: "" };

function OnlineMarket({ market }: { market: TransferMarket }) {
  const router = useRouter();
  const { serverNow } = market;
  const [filters, setFilters] = useState(initialFilters);
  const [clock, setClock] = useState({ sample: serverNow, now: serverNow });

  useEffect(() => {
    const receivedAt = performance.now();
    const timer = window.setInterval(() => {
      setClock({ sample: serverNow, now: serverNow + performance.now() - receivedAt });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [serverNow]);

  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 15_000);
    return () => window.clearInterval(timer);
  }, [router]);

  const now = clock.sample === serverNow ? clock.now : serverNow;

  return (
    <>
      <dl className="flex flex-wrap gap-x-8 gap-y-2 rounded-xl border border-brand-green bg-brand-deep p-4">
        <div><dt>Bütçe</dt><dd>{formatAslan(market.budget)}</dd></div>
        <div><dt>Bloke</dt><dd>{formatAslan(market.blocked)}</dd></div>
        <div><dt>Kullanılabilir</dt><dd className="font-bold text-brand-lime">{formatAslan(market.available)}</dd></div>
      </dl>
      <fieldset className="flex flex-wrap gap-2">
        <legend>Pazar filtreleri</legend>
        <select aria-label="Rol" className={field} value={filters.position}
          onChange={(event) => setFilters({ ...filters, position: event.target.value })}>
          <option value="">Tüm roller</option>
          {POSITIONS.map((position) => (
            <optgroup key={position} label={POSITION_LABELS[position]}>
              {position !== "GK" && <option value={position}>Tüm {POSITION_LABELS[position].toLocaleLowerCase("tr-TR")}</option>}
              {ROLES.filter((role) => roleLine(role) === position).map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
            </optgroup>
          ))}
        </select>
        {numericFilters.map(([key, label]) => (
          <input key={key} aria-label={label} placeholder={label} className={`${field} w-36`} type="number" min="0"
            value={filters[key]} onChange={(event) => setFilters({ ...filters, [key]: event.target.value })} />
        ))}
        <select aria-label="Sıralama" className={field} value={filters.sort}
          onChange={(event) => setFilters({ ...filters, sort: event.target.value })}>
          <option value="end">Bitiş zamanı</option>
          <option value="price">En düşük fiyat</option>
        </select>
      </fieldset>
      <OfferTable title="Pazar" listings={filterListings(market.market, filters)} mode="market" now={now} />
      <OfferTable title="İlanlarım" listings={market.own} mode="own" now={now} />
      <section className="space-y-2 rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Satışa çıkar</h2>
        {market.players.length > 0 ? (
          <TransferForm action={listPlayer} label="İlan aç" primary>
            <select name="player" aria-label="Oyuncu" className={field} defaultValue="" required>
              <option value="" disabled>Oyuncu seç</option>
              {market.players.map(({ id, name, shirtNumber }) => <option key={id} value={id}>{shirtNumber} · {name}</option>)}
            </select>
            <label className="flex flex-wrap items-center gap-2">Başlangıç fiyatı (AS)
              <input className={`${field} w-32`} name="amount" type="number" min="1" step="1" required />
            </label>
          </TransferForm>
        ) : <p>Satışa çıkarılabilecek oyuncu yok.</p>}
      </section>
      <OfferTable title="Tekliflerim" listings={market.bids} mode="bids" now={now} />
      <OfferTable title="Son transferler" listings={market.recent} mode="recent" now={now} />
    </>
  );
}

export function TransferScreen({ market }: { market: TransferMarket | null }) {
  return (
    <div className="mx-auto max-w-6xl space-y-4 text-brand-silver">
      <h1 className="font-display text-3xl font-extrabold italic">Transfer pazarı</h1>
      {market ? <OnlineMarket market={market} /> : (
        <div className="space-y-2 rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
          <p>Transfer pazarı için bir dünyaya katıl.</p>
          <Link href="/dunya" className="text-brand-lime underline">Dünyaya git</Link>
        </div>
      )}
    </div>
  );
}

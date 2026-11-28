"use client";

import { ratingFromAttributes } from "@futballion/engine";
import { POSITION_LABELS, POSITIONS } from "@futballion/shared";
import { blockedAmount, minimumNextBid, timeLeftMs } from "@futballion/transfer";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { loadClub, type SavedClub } from "@/features/team-builder/lib/storage";
import { account, createListing, demoMarket, filterListings, highestPrice, openListings, submitBid, type Listing } from "./lib/market";

const field = "w-full rounded-lg border border-brand-green bg-brand-charcoal p-2 text-brand-silver focus-visible:outline-brand-lime";
const button = "rounded-lg border border-brand-green px-4 py-2 font-semibold hover:bg-brand-green/30";
const primary = "rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal";
const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
const filters = [["minAge", "En az yaş"], ["maxAge", "En çok yaş"], ["minPrice", "En düşük fiyat"], ["maxPrice", "En yüksek fiyat"]] as const;
const initialFilters = { position: "", minAge: "", maxAge: "", minPrice: "", maxPrice: "", sort: "end" };

function countdown(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 3600)} sa ${Math.floor(seconds / 60) % 60} dk ${seconds % 60} sn`;
}

function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="transfer-dialog-title" onClose={close}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-brand-green bg-brand-deep p-5 text-brand-silver backdrop:bg-brand-charcoal/80">
      <h2 id="transfer-dialog-title" className="mb-4 font-display text-xl font-bold">{title}</h2>
      {children}
    </dialog>
  );
}

export function TransferScreen() {
  const [market, setMarket] = useState<{ club: SavedClub | null; key: string; listings: Listing[] }>();
  const [now, setNow] = useState<Date>();
  const [query, setQuery] = useState(initialFilters);
  const [dialog, setDialog] = useState<{ kind: "sale" } | { kind: "bid"; id: string }>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const club = loadClub();
    const key = `futballion.transfer.v1.${club?.createdAt ?? "ziyaretci"}`;
    const timestamp = new Date();
    let listings: Listing[] | undefined;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const stored: unknown = JSON.parse(raw);
        if (Array.isArray(stored)) listings = stored;
      }
      if (!listings) {
        listings = demoMarket(timestamp);
        window.localStorage.setItem(key, JSON.stringify(listings));
      }
    } catch {
      // Depolama kullanılamadığında pazar oturum boyunca bellekte kalır.
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı kaydını yükle
    setMarket({ club, key, listings: listings ?? demoMarket(timestamp) });
    setNow(timestamp);
    const interval = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  if (!market || !now) return <p role="status">Transfer pazarı yükleniyor…</p>;
  const { club, listings, key } = market;
  const current = club ? account(club.id, club.players, listings, now) : null;
  const visible = filterListings(openListings(listings, now), query);
  const target = dialog?.kind === "bid" ? listings.find(({ auction }) => auction.id === dialog.id) : undefined;
  const close = () => { setDialog(undefined); setError(""); };

  function save(next: Listing[], message: string) {
    setMarket({ club, key, listings: next });
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
      setNotice(message);
    } catch {
      setNotice(`${message} Tarayıcı kaydı yapılamadı. Değişiklik bu oturumda geçerli.`);
    }
    close();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!club) return;
    const data = new FormData(event.currentTarget);
    const amount = Number(data.get("amount"));
    const timestamp = new Date();
    const fresh = account(club.id, club.players, listings, timestamp);
    if (target) {
      const result = submitBid(target, club.id, amount, fresh, timestamp);
      if (!result.ok) return setError(result.reason);
      save(listings.map((listing) => listing === target ? { ...listing, auction: result.auction } : listing), "Teklifiniz kaydedildi.");
    } else {
      const result = createListing(fresh, String(data.get("playerId")), amount, timestamp);
      if (!result.listing) return setError(result.error);
      save([...listings, result.listing], "Oyuncunuz satışa çıkarıldı.");
    }
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5 text-brand-silver">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold italic">Transfer pazarı</h1>
          <p className="mt-1 text-sm">Deneme pazarı</p>
        </div>
        {club
          ? <button className={dialog ? button : primary} onClick={() => setDialog({ kind: "sale" })}>Satışa çıkar</button>
          : <Link className={button} href="/kulup-kur">Teklif vermek için kulüp kur</Link>}
      </header>

      {current && <p className="rounded-lg bg-brand-deep px-4 py-3 text-sm">
        Bütçe {money.format(current.budget)} · Bloke {money.format(current.blocked)} · Kullanılabilir {money.format(current.budget - current.blocked)}
      </p>}
      <p role="status" className={notice ? "text-sm" : "sr-only"}>{notice}</p>

      <div className="grid grid-cols-2 gap-3 rounded-xl border border-brand-green/50 p-4 lg:grid-cols-6">
        <label className="text-sm">Mevki
          <select className={field} value={query.position} onChange={(event) => setQuery({ ...query, position: event.target.value })}>
            <option value="">Tümü</option>
            {POSITIONS.map((position) => <option key={position} value={position}>{POSITION_LABELS[position]}</option>)}
          </select>
        </label>
        {filters.map(([key, label]) => <label key={key} className="text-sm">{label}
          <input className={field} type="number" min="0" value={query[key]} onChange={(event) => setQuery({ ...query, [key]: event.target.value })} />
        </label>)}
        <label className="text-sm">Sıralama
          <select className={field} value={query.sort} onChange={(event) => setQuery({ ...query, sort: event.target.value })}>
            <option value="end">Bitişe en yakın</option>
            <option value="price">En düşük fiyat</option>
          </select>
        </label>
      </div>

      {visible.length === 0 ? <p className="py-6 text-center">Bu ölçütlere uyan açık artırma yok.</p> :
        <div className="overflow-x-auto rounded-xl border border-brand-green/50">
          <table className="w-full whitespace-nowrap text-left text-sm [&_td]:p-3 [&_th]:p-3">
            <thead className="bg-brand-deep">
              <tr><th>Oyuncu</th><th>Mevki</th><th>Yaş</th><th>Genel güç</th><th>En yüksek teklif</th><th>Kalan süre</th><th>İşlem</th></tr>
            </thead>
            <tbody>
              {visible.map(({ auction, player }) => {
                const price = highestPrice(auction);
                return (
                  <tr key={auction.id} className="border-t border-brand-green/40">
                    <th scope="row">{player.firstName} {player.lastName}</th>
                    <td>{POSITION_LABELS[player.position]}</td>
                    <td>{player.age}</td>
                    <td>{ratingFromAttributes(player.position, player.attributes)}</td>
                    <td>{price ? money.format(price) : <>Teklif yok <span className="block text-xs">Başlangıç {money.format(auction.startPrice)}</span></>}</td>
                    <td className="tabular-nums">{countdown(timeLeftMs(auction, now))}</td>
                    <td>{club && (auction.sellerClubId === club.id ? "Satışta" :
                      <button className={button} onClick={() => setDialog({ kind: "bid", id: auction.id })}
                        aria-label={`${player.firstName} ${player.lastName} için teklif ver`}>Teklif ver</button>)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>}

      {dialog && current && club &&
        <Dialog close={close} title={target ? `${target.player.firstName} ${target.player.lastName} için teklif ver` : "Oyuncu satışa çıkar"}>
          <form className="space-y-4" onSubmit={submit} noValidate>
            {target ? <div className="space-y-1 text-sm">
              <p>En az teklif {money.format(minimumNextBid(target.auction))}</p>
              <p>Bütçe {money.format(current.budget)} · Bloke {money.format(current.blocked)}</p>
              <p>Bu teklif için kullanılabilir {money.format(current.budget - blockedAmount(club.id, current.open.filter(({ id }) => id !== target.auction.id)))}</p>
            </div> : <label className="block text-sm">Oyuncu
              <select className={field} name="playerId" defaultValue="">
                <option value="" disabled>Oyuncu seçin</option>
                {current.saleOptions.map((player) => <option key={player.id} value={player.id}>{player.firstName} {player.lastName}</option>)}
              </select>
            </label>}
            <label className="block text-sm">{target ? "Teklif tutarı (₺)" : "Başlangıç fiyatı (₺)"}
              <input className={field} name="amount" type="number" min="1" step="1" required
                defaultValue={target ? minimumNextBid(target.auction) : undefined} />
            </label>
            {error && <p role="alert" className="rounded-lg bg-brand-charcoal p-2 text-sm">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={button} onClick={close}>Vazgeç</button>
              <button className={primary} type="submit">{target ? "Teklifi gönder" : "Satışa çıkar"}</button>
            </div>
          </form>
        </Dialog>}
    </section>
  );
}

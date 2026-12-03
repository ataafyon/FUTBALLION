"use client";

import type { Crest } from "@futballion/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { ClubCrest } from "../crest/components/ClubCrest";
import { checkFriendlySlot, proposeFriendly, respondFriendly, withdrawFriendly } from "./lib/actions";
import { homeName, kickoffFormat, STATUS_LABELS, type ActionResult, type FriendlyOffer, type FriendlyState } from "./lib/types";

const field = "w-full rounded-lg border border-brand-green bg-brand-charcoal p-2 text-brand-silver";
const button = "rounded-lg border border-brand-green px-3 py-1.5 text-sm font-semibold hover:bg-brand-green/30 disabled:opacity-50";
const primary = "rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal disabled:opacity-50";

/** datetime-local değeri (tarayıcının saatine göre) → ISO; geçersizse boş. */
function toIso(local: string) {
  const ms = Date.parse(local);
  return local && Number.isFinite(ms) ? new Date(ms).toISOString() : "";
}

function OfferLine({ offer, mine, crests, children }: { offer: FriendlyOffer; mine: boolean; crests: FriendlyState["crests"]; children?: ReactNode }) {
  const other = mine ? offer.toClub : offer.fromClub;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-green/30 py-2">
      <span>
        <TeamName name={other.name} crest={crests?.[other.id]} /> · <time dateTime={offer.kickoffAt} className="font-display font-bold tabular-nums">{kickoffFormat.format(new Date(offer.kickoffAt))}</time> · Ev sahibi {homeName(offer)}
        <span className="ml-2 text-xs">{STATUS_LABELS[offer.status]}</span>
      </span>
      {children}
    </li>
  );
}

function TeamName({ name, crest }: { name: string; crest: Crest | undefined }) {
  return (
    <span className="inline-flex items-center gap-2 align-middle font-semibold">
      {crest && <ClubCrest crest={crest} name={name} size={24} />}
      {name}
    </span>
  );
}

export function FriendlyScreen({ state }: { state: FriendlyState | null }) {
  const router = useRouter();
  const [opponent, setOpponent] = useState("");
  const [kickoff, setKickoff] = useState("");
  const [home, setHome] = useState<"me" | "them">("me");
  const [slot, setSlot] = useState<{ key: string; problem: string | null } | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const iso = toIso(kickoff);
  const key = `${opponent}|${iso}`;

  useEffect(() => {
    if (!opponent || !iso) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void checkFriendlySlot(opponent, iso).then((problem) => {
        if (active) setSlot({ key, problem });
      }).catch(() => {
        if (active) setSlot({ key, problem: "Uygunluk kontrol edilemedi." });
      });
    }, 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [opponent, iso, key]);

  if (!state) {
    return (
      <section className="mx-auto max-w-3xl space-y-3 text-brand-silver">
        <h1 className="font-display text-3xl font-extrabold italic">Dostluk maçları</h1>
        <p>Dostluk maçı için bir dünyaya katıl.</p>
        <Link className="text-brand-lime underline" href="/dunya">Dünyalar</Link>
      </section>
    );
  }

  const checked = slot?.key === key ? slot : null;
  const canSend = Boolean(opponent && iso) && checked !== null && checked.problem === null && !pending;

  function run(action: () => Promise<ActionResult>, success: string) {
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? success : result.error);
      if (result.ok) router.refresh();
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;
    run(async () => {
      const result = await proposeFriendly(opponent, iso, home === "me");
      if (result.ok) { setKickoff(""); setSlot(null); }
      return result;
    }, "Teklif gönderildi.");
  }

  const incoming = state.incoming.filter((offer) => offer.status === "pending");
  const outgoing = state.outgoing.filter((offer) => offer.status === "pending");
  const history = [...state.incoming, ...state.outgoing]
    .filter((offer) => offer.status !== "pending")
    .sort((a, b) => Date.parse(b.kickoffAt) - Date.parse(a.kickoffAt))
    .slice(0, 10);

  return (
    <section className="mx-auto max-w-3xl space-y-5 text-brand-silver">
      <header>
        <h1 className="font-display text-3xl font-extrabold italic">Dostluk maçları</h1>
        <p className="text-sm">%50 bilet payı · Lig puanı yok</p>
      </header>

      <form onSubmit={submit} aria-label="Dostluk maçı teklif et" className="grid gap-3 rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm sm:grid-cols-2">
        <div className="sm:col-span-2"><h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Yeni teklif</h2></div>
        <label className="text-sm">Rakip
          <select className={field} value={opponent} onChange={(event) => setOpponent(event.target.value)}>
            <option value="">Kulüp seç</option>
            {state.opponents.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="text-sm">Gün ve saat
          <input className={field} type="datetime-local" step={900} value={kickoff}
            onChange={(event) => setKickoff(event.target.value)} />
        </label>
        <fieldset className="text-sm sm:col-span-2">
          <legend>Ev sahibi</legend>
          <label className="mr-4"><input type="radio" name="home" checked={home === "me"} onChange={() => setHome("me")} /> {state.club.name}</label>
          <label><input type="radio" name="home" checked={home === "them"} onChange={() => setHome("them")} /> Rakip</label>
        </fieldset>
        {checked?.problem && <p role="alert" className="rounded-lg bg-brand-charcoal p-2 text-sm sm:col-span-2">{checked.problem}</p>}
        {state.opponents.length === 0 && <p className="text-sm sm:col-span-2">Bu dünyada başka gerçek menajer yok.</p>}
        <div className="sm:col-span-2">
          <button type="submit" className={primary} disabled={!canSend}>Teklif gönder</button>
        </div>
      </form>
      {message && <p role="status" className="text-sm">{message}</p>}

      <section aria-label="Gelen teklifler" className="rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Gelen teklifler</h2>
        {incoming.length === 0 ? <p className="text-sm">Bekleyen teklif yok.</p> : (
          <ul>{incoming.map((offer) => (
            <OfferLine key={offer.id} offer={offer} crests={state.crests} mine={false}>
              <span className="flex gap-2">
                <button className={button} disabled={pending} onClick={() => run(() => respondFriendly(offer.id, true), "Teklif kabul edildi.")}>Kabul et</button>
                <button className={button} disabled={pending} onClick={() => run(() => respondFriendly(offer.id, false), "Teklif reddedildi.")}>Reddet</button>
              </span>
            </OfferLine>
          ))}</ul>
        )}
      </section>

      <section aria-label="Gönderilen teklifler" className="rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Gönderilen teklifler</h2>
        {outgoing.length === 0 ? <p className="text-sm">Bekleyen teklifin yok.</p> : (
          <ul>{outgoing.map((offer) => (
            <OfferLine key={offer.id} offer={offer} crests={state.crests} mine>
              <button className={button} disabled={pending} onClick={() => run(() => withdrawFriendly(offer.id), "Teklif geri çekildi.")}>Geri çek</button>
            </OfferLine>
          ))}</ul>
        )}
      </section>

      <section aria-label="Dostluk maçları" className="rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Maçlar</h2>
        {state.matches.length === 0 ? <p className="text-sm">Henüz dostluk maçı yok.</p> : (
          <ul>{state.matches.map((match) => (
            <li key={match.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-green/30 py-2">
              <div>
                <time dateTime={match.kickoffAt} className="block text-sm">{kickoffFormat.format(new Date(match.kickoffAt))}</time>
                <div className="flex flex-wrap items-center gap-x-2">
                  <TeamName name={match.home} crest={match.homeCrest} />
                  <strong className="font-display text-lg font-extrabold tabular-nums">{match.score ?? "–"}</strong>
                  <TeamName name={match.away} crest={match.awayCrest} />
                </div>
              </div>
              <Link className="text-sm text-brand-lime underline" href={`/mac/${encodeURIComponent(match.id)}/canli`}>
                {match.score ? "Maça git" : "İzle"}
              </Link>
            </li>
          ))}</ul>
        )}
      </section>

      {history.length > 0 && (
        <section aria-label="Geçmiş teklifler" className="rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Geçmiş teklifler</h2>
          <ul>{history.map((offer) => (
            <OfferLine key={offer.id} offer={offer} crests={state.crests} mine={offer.fromClub.id === state.club.id} />
          ))}</ul>
        </section>
      )}
    </section>
  );
}

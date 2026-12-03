"use client";

import Link from "next/link";
import { useState } from "react";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import { LoadingStatus } from "@/features/season/LoadingStatus";
import { useSeason } from "@/features/season/useSeason";
import { buildNewsFeed, type NewsItem } from "./lib/feed";

function NewsCard({ item }: { item: NewsItem }) {
  return (
    <li>
      <article
        className={`rounded-2xl border p-4 ${item.isUser ? "border-brand-lime/50 bg-brand-green/30" : "border-brand-green/40 bg-brand-deep/30"}`}
      >
        <div className="flex items-center justify-between gap-3 text-xs text-brand-silver/80">
          <span>{item.round}. hafta</span>
          {item.isUser && <span className="font-bold uppercase tracking-wide text-brand-lime">Senin maçın</span>}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <ClubCrest crest={item.home.crest} name={item.home.name} size={36} />
          <span className="rounded-md bg-brand-charcoal px-2.5 py-1 font-mono text-lg font-bold text-brand-silver">
            {item.homeGoals} - {item.awayGoals}
          </span>
          <ClubCrest crest={item.away.crest} name={item.away.name} size={36} />
          <span className="min-w-0 truncate text-sm text-brand-silver">
            {item.home.shortName} – {item.away.shortName}
          </span>
        </div>
        <h2 className="mt-3 font-display text-lg font-bold italic leading-snug text-brand-silver">{item.headline}</h2>
        <p className="mt-1.5 text-sm text-brand-silver">{item.summary}</p>
      </article>
    </li>
  );
}

export function NewsFeedScreen() {
  const { season, loading } = useSeason();
  const [onlyMine, setOnlyMine] = useState(false);

  if (loading) return <LoadingStatus label="Haberler" />;

  if (!season) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-12 text-center">
        <h1 className="font-display text-3xl font-extrabold italic text-brand-silver">Haberler</h1>
        <p className="mt-3 text-brand-silver">Ligin henüz başlamadı. Önce kulübünü kur.</p>
        <Link
          href="/kulup-kur"
          className="mt-6 inline-block -skew-x-6 rounded-lg bg-brand-lime px-8 py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal"
        >
          Kulübünü kur
        </Link>
      </section>
    );
  }

  const feed = buildNewsFeed(season, onlyMine);
  const hasAny = season.fixtures.some((f) => f.result);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold italic text-brand-silver">Haberler</h1>
        <label className="flex items-center gap-2 text-sm text-brand-silver">
          <input
            type="checkbox"
            checked={onlyMine}
            onChange={(e) => setOnlyMine(e.target.checked)}
            className="h-4 w-4 accent-brand-lime"
          />
          Sadece benim maçlarım
        </label>
      </header>

      {!hasAny ? (
        <p className="rounded-2xl border border-brand-green/40 bg-brand-deep/30 px-6 py-12 text-center text-brand-silver">
          Henüz haber yok. İlk maç günü bekleniyor.
        </p>
      ) : (
        <ul className="space-y-3">
          {feed.map((item) => (
            <NewsCard key={item.fixture.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

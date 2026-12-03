// Rakip raporu kartı (sadece gösterim). Veri lib/report.ts'ten gelir.
import { ClubCrest } from "../crest/components/ClubCrest";
import { formatKickoffTr } from "../fixtures/lib/fixtures";
import type { Outcome, ScoutingReport } from "./lib/report";

const OUTCOME_STYLE: Record<Outcome, { className: string; title: string }> = {
  G: { className: "bg-brand-lime text-brand-charcoal", title: "Galibiyet" },
  B: { className: "bg-brand-silver/25 text-brand-silver", title: "Beraberlik" },
  M: { className: "border border-brand-silver/40 text-brand-silver/70", title: "Mağlubiyet" },
};

const heading = "font-display text-sm font-bold uppercase tracking-wide text-brand-silver/80";

export function ScoutingReportCard({ report }: { report: ScoutingReport }) {
  const { opponent, recent, formations, topScorers, suspended } = report;
  return (
    <details open className="group rounded-2xl border border-brand-green/50 bg-brand-deep/40" aria-label="Rakip raporu">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
        <ClubCrest crest={opponent.crest} name={opponent.name} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block text-xs uppercase tracking-wide text-brand-silver/70">Rakip raporu · sıradaki rakip</span>
          <span className="block truncate font-display text-xl font-extrabold italic text-brand-silver">{opponent.name}</span>
        </span>
        <span aria-hidden className="text-brand-silver transition-transform group-open:rotate-180">▾</span>
      </summary>

      <div className="grid gap-5 border-t border-brand-green/30 p-4 md:grid-cols-3">
        <section aria-labelledby="rapor-son5" className="md:col-span-3">
          <h3 id="rapor-son5" className={heading}>Son 5 maç</h3>
          {recent.length === 0 ? (
            <p className="mt-2 text-sm text-brand-silver/70">Henüz bitmiş maçı yok.</p>
          ) : (
            <ol className="mt-2 space-y-1.5" data-testid="son-maclar">
              {recent.map((m) => (
                <li key={m.fixtureId} className="flex items-center gap-2 text-sm" data-round={m.round}>
                  <span
                    title={OUTCOME_STYLE[m.outcome].title}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[0.625rem] font-bold ${OUTCOME_STYLE[m.outcome].className}`}
                  >
                    <span aria-hidden>{m.outcome}</span>
                    <span className="sr-only">{OUTCOME_STYLE[m.outcome].title}</span>
                  </span>
                  <span className="w-8 shrink-0 font-mono font-bold text-brand-silver">
                    {m.goalsFor}-{m.goalsAgainst}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-brand-silver">
                    <span className="text-brand-silver/70">{m.home ? "İç saha" : "Deplasman"} · </span>
                    {m.against?.name ?? "Bilinmeyen kulüp"}
                  </span>
                  <span className="hidden shrink-0 text-xs text-brand-silver/60 sm:inline">
                    <time dateTime={m.kickoffAt}>{formatKickoffTr(m.kickoffAt)}</time>
                  </span>
                  <span className="w-14 shrink-0 text-right font-mono text-xs text-brand-silver/80">{m.formation ?? "–"}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="rapor-dizilis">
          <h3 id="rapor-dizilis" className={heading}>Dizilişler (son 5 maç)</h3>
          {formations.length === 0 ? (
            <p className="mt-2 text-sm text-brand-silver/70">Diziliş bilgisi yok.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-2" data-testid="dizilisler">
              {formations.map((f, i) => (
                <li
                  key={f.formation}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-sm ${i === 0 ? "border-brand-lime/60 text-brand-lime" : "border-brand-green/50 text-brand-silver"}`}
                >
                  {f.formation} <span className="text-brand-silver/70">×{f.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="rapor-golcu">
          <h3 id="rapor-golcu" className={heading}>En golcüler (sezon)</h3>
          {topScorers.length === 0 ? (
            <p className="mt-2 text-sm text-brand-silver/70">Henüz gol atan yok.</p>
          ) : (
            <ol className="mt-2 space-y-1 text-sm">
              {topScorers.map((s) => (
                <li key={s.playerId} className="flex justify-between gap-2 text-brand-silver">
                  <span className="truncate">{s.name}</span>
                  <span className="font-mono font-bold">{s.goals}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="rapor-ceza">
          <h3 id="rapor-ceza" className={heading}>Cezalı (sıradaki maçta yok)</h3>
          {suspended.length === 0 ? (
            <p className="mt-2 text-sm text-brand-silver/70">Cezalı oyuncu yok.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {suspended.map((p) => (
                <li key={p.id} className="flex justify-between gap-2 text-brand-silver">
                  <span className="truncate">{p.name}</span>
                  <span className="text-xs text-brand-silver/70">{p.matches} maç</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="border-t border-brand-green/30 px-4 py-2 text-[0.6875rem] text-brand-silver/60">
        {"Bu rapor herkese aynıdır ve sadece bitmiş maçlardan hazırlanır. Rakibin bir sonraki taktiği, ilk 11'i, antrenmanı ve kondisyonu gizlidir."}
      </p>
    </details>
  );
}

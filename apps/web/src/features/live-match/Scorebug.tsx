// TV yayını gibi skor kutusu, gol bandı ve olay çizelgesi (GÖR-28).
// Hepsi oynatma anından hesaplanır; gelecekteki olaylar görünmez.
import type { MatchScript, Side } from "@futballion/match-script";
import { TIMELINE_LABELS, shortTeamName, type GoalBanner, type TimelineEntry } from "./lib/scoreboard";
import styles from "./Scorebug.module.css";

type Teams = Pick<MatchScript, "home" | "away">;

function TeamStrip({ color }: { color: string }) {
  return <span aria-hidden="true" className="w-1.5 shrink-0" style={{ backgroundColor: color }} />;
}

/** Görüntünün sol üst köşesindeki skor kutusu: "YLD 1 – 0 POY 23:41". Ekran okuyucu skoru başlıktan okur. */
export function Scorebug({ teams, score, clock }: { teams: Teams; score: { home: number; away: number }; clock: string }) {
  return (
    <div aria-hidden="true" data-testid="scorebug"
      className="pointer-events-none absolute left-2 top-2 z-30 flex overflow-hidden rounded-md bg-brand-charcoal/85 font-display text-xs font-extrabold leading-none tabular-nums text-brand-silver shadow-lg sm:text-sm">
      <TeamStrip color={teams.home.primaryColor} />
      <span className="px-1.5 py-1.5">{shortTeamName(teams.home)}</span>
      <span className="bg-brand-deep px-2 py-1.5">{score.home} – {score.away}</span>
      <span className="px-1.5 py-1.5">{shortTeamName(teams.away)}</span>
      <TeamStrip color={teams.away.primaryColor} />
      <span className="border-l border-brand-green/60 px-1.5 py-1.5 text-brand-lime">{clock}</span>
    </div>
  );
}

/** Gol anında 3 sn'lik bant: "GOL! Yılmaz 23'" ve yeni skor, golü atan takımın renginde. */
export function GoalBand({ teams, banner }: { teams: Teams; banner: GoalBanner | null }) {
  if (!banner) return null;
  const team = teams[banner.side];
  return (
    <div key={banner.id} aria-hidden="true" data-testid="goal-band"
      className={`pointer-events-none absolute bottom-3 left-1/2 z-30 flex max-w-[calc(100%-1rem)] items-stretch overflow-hidden rounded-lg bg-brand-charcoal/90 shadow-lg ${styles.goalBand}`}>
      <span aria-hidden="true" className="w-2 shrink-0" style={{ backgroundColor: team.primaryColor }} />
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 px-3 py-1.5">
        <strong className="font-display text-xl font-black italic text-brand-lime sm:text-3xl">GOL!</strong>
        <span className="min-w-0 truncate font-display text-base font-bold sm:text-xl">{banner.name} {banner.minuteLabel}</span>
        <span className="font-display text-sm font-bold tabular-nums sm:text-base">
          {shortTeamName(teams.home)} {banner.score.home} – {banner.score.away} {shortTeamName(teams.away)}
        </span>
      </p>
    </div>
  );
}

function TimelineColumn({ entries, side, teamName }: { entries: TimelineEntry[]; side: Side; teamName: string }) {
  const own = entries.filter((entry) => entry.side === side);
  return (
    <ol aria-label={`${teamName} goller ve kartlar`}
      className={`min-w-0 space-y-0.5 text-xs font-medium sm:text-sm ${side === "home" ? "text-right" : "text-left"}`}>
      {own.map((entry) => (
        <li key={entry.id} className="break-words">
          <span aria-hidden="true">{TIMELINE_LABELS[entry.kind].icon}</span>
          <span className="sr-only">{TIMELINE_LABELS[entry.kind].label}</span>{" "}
          <span className="tabular-nums">{entry.minuteLabel}</span> {entry.name}
        </li>
      ))}
    </ol>
  );
}

/** İki sütunlu olay çizelgesi: solda ev sahibi, sağda deplasman. Olay yoksa hiç yer kaplamaz. */
export function EventTimeline({ teams, entries }: { teams: Teams; entries: TimelineEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div data-testid="event-timeline" className="grid grid-cols-[1fr_auto_1fr] gap-3">
      <TimelineColumn entries={entries} side="home" teamName={teams.home.name} />
      <span aria-hidden="true" className="w-12 sm:w-16" />
      <TimelineColumn entries={entries} side="away" teamName={teams.away.name} />
    </div>
  );
}

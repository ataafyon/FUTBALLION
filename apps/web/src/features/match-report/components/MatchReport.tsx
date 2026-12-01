import type { Crest, MatchEventType, Player } from "@futballion/shared";
import { ClubCrest } from "../../crest/components/ClubCrest";
import { sidePlayerIds } from "../lib/analysis-view";
import { matchStatistics } from "../lib/statistics";
import { MatchAnalysisView } from "./MatchAnalysisView";
import { ReportTabs } from "./ReportTabs";
import type { TrainingMatchResult } from "../lib/training-absences";

type ReportClub = {
  name: string;
  crest: Crest;
  players?: readonly Player[];
};

const EVENT_LABELS: Record<MatchEventType, string> = {
  goal: "Gol",
  chance: "Gol fırsatı",
  yellow: "Sarı kart",
  red: "Kırmızı kart",
  injury: "Sakatlık",
  substitution: "Oyuncu değişikliği",
  corner: "Korner",
  free_kick: "Serbest vuruş",
  penalty: "Penaltı",
  penalty_missed: "Kaçan penaltı",
};

export function MatchReport({ result, homeClub, awayClub, minute }: {
  result: TrainingMatchResult;
  homeClub: ReportClub;
  awayClub: ReportClub;
  minute?: number;
}) {
  const events = result.events
    .filter((event) => minute === undefined || event.minute <= minute)
    .sort((a, b) => a.minute - b.minute);
  const { home, away } = matchStatistics(result, events);
  const homeGoals = minute === undefined ? result.homeGoals : home.goals;
  const awayGoals = minute === undefined ? result.awayGoals : away.goals;
  const absences = Object.entries(result.trainingAbsences ?? {}).sort(([, a], [, b]) => a.localeCompare(b, "tr"));
  const names = new Map(Object.entries(result.playerNames ?? {}));
  for (const club of [homeClub, awayClub]) {
    for (const player of club.players ?? []) names.set(player.id, `${player.firstName} ${player.lastName}`);
  }
  const stats = [
    { label: "Atak", home: home.attacks, away: away.attacks },
    { label: "Gol fırsatı", home: home.chances, away: away.chances },
    { label: "İsabet", home: `%${home.accuracy}`, away: `%${away.accuracy}` },
  ];

  const details = (
    <>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-brand-green/60 bg-brand-deep/40 p-4">
          <h2 className="font-display text-xl font-bold italic">Maç istatistikleri</h2>
          <table className="mt-3 w-full table-fixed text-center text-sm">
            <thead>
              <tr>
                <th scope="col" className="py-2">Ev sahibi</th>
                <th scope="col" className="sr-only">İstatistik</th>
                <th scope="col" className="py-2">Deplasman</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((stat) => (
                <tr key={stat.label} className="border-t border-brand-green/60 tabular-nums">
                  <td className="py-2 font-semibold">{stat.home}</td>
                  <th scope="row" className="py-2 font-normal">{stat.label}</th>
                  <td className="py-2 font-semibold">{stat.away}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs">İsabet, gole dönüşen fırsatların oranıdır.</p>
        </section>

        <section className="rounded-2xl border border-brand-green/60 bg-brand-deep/40 p-4">
          <h2 className="font-display text-xl font-bold italic">Maç olayları</h2>
          {events.length === 0 ? (
            <p className="mt-3 text-sm">Gösterilecek maç olayı yok.</p>
          ) : (
            <ol className="mt-3 divide-y divide-brand-green/60">
              {events.map((event, index) => {
                const club = event.teamId === result.homeTeamId ? homeClub : awayClub;
                const player = event.playerId && names.get(event.playerId);
                const replacement = event.replacementId &&
                  (names.get(event.replacementId) ?? result.substitutes?.[event.replacementId]?.name);
                return (
                  <li key={index} className="flex items-start gap-3 py-2 text-sm">
                    <span className="w-8 shrink-0 tabular-nums">{event.minute}′</span>
                    <div className="min-w-0">
                      <p className={event.type === "goal" ? "font-bold text-brand-lime" : "font-medium"}>
                        {EVENT_LABELS[event.type]}
                      </p>
                      <p className="wrap-break-word">
                        {club.name}{player && ` · ${player}`}
                      </p>
                      {event.type === "substitution" && <p>Giren oyuncu: {replacement ?? "Yedek oyuncu"}</p>}
                      {event.matchesOut !== undefined && <p>{event.matchesOut} maç oynayamaz</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
      {minute === undefined && result.playerMinutes && (
        <section className="rounded-2xl border border-brand-green/60 bg-brand-deep/40 p-4">
          <h2 className="font-display text-xl font-bold italic">Oynanan süre</h2>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            {Object.entries(result.playerMinutes).map(([id, played]) => (
              <li key={id} className="flex justify-between gap-2">
                <span>{names.get(id) ?? "Oyuncu"}</span>
                <span className="tabular-nums">{played} dk{result.playerEnergy?.[id] !== undefined && ` · Enerji %${Math.round(result.playerEnergy[id])}`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );

  return (
    <div className="space-y-4">
      <section aria-label="Maç skoru" className="rounded-2xl border border-brand-green bg-brand-deep p-4 text-center sm:p-8">
        <p className="mb-5 text-sm font-semibold">{minute === undefined ? "Maç sonu" : `${minute}. dakika`}</p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-8">
          <div className="flex min-w-0 flex-col items-center gap-2">
            <ClubCrest crest={homeClub.crest} name={homeClub.name} size={56} />
            <p className="break-all text-sm font-semibold sm:text-base">{homeClub.name}</p>
            <p className="text-xs">Ev sahibi</p>
          </div>
          <p aria-label={`Skor ${homeGoals} - ${awayGoals}`} className="whitespace-nowrap font-display text-3xl font-extrabold italic tabular-nums sm:text-5xl">
            {homeGoals} – {awayGoals}
          </p>
          <div className="flex min-w-0 flex-col items-center gap-2">
            <ClubCrest crest={awayClub.crest} name={awayClub.name} size={56} />
            <p className="break-all text-sm font-semibold sm:text-base">{awayClub.name}</p>
            <p className="text-xs">Deplasman</p>
          </div>
        </div>
      </section>

      {minute === undefined && absences.length > 0 && (
        <section className="rounded-2xl border border-brand-green bg-brand-deep p-4 text-brand-silver">
          <h2 className="font-display text-xl font-bold">Antrenmanda olduğu için oynamadı</h2>
          <ul className="mt-2 list-disc pl-5">
            {absences.map(([id, name]) => <li key={id}>{name}</li>)}
          </ul>
        </section>
      )}
      {minute === undefined ? (
        <ReportTabs label="Maç raporu bölümleri" tabs={[
          { id: "olaylar", label: "Olaylar", content: details },
          {
            id: "analiz", label: "Analiz", content: (
              <MatchAnalysisView analysis={result.analysis} teams={{ home: homeClub.name, away: awayClub.name }}
                sidePlayers={{
                  home: sidePlayerIds(result, "home", homeClub.players),
                  away: sidePlayerIds(result, "away", awayClub.players),
                }}
                nameOf={(id) => names.get(id) ?? result.substitutes?.[id]?.name ?? "Oyuncu"} />
            ),
          },
        ]} />
      ) : details}
    </div>
  );
}

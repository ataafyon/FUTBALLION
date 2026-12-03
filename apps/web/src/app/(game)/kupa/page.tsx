import { ClubCrest } from "../../../features/crest/components/ClubCrest";
import { cupLoser, formatCupScore } from "../../../features/cup/lib/bracket";
import { loadCup } from "../../../features/cup/lib/load-cup";
import { formatKickoffTr } from "@futballion/schedule";

export const metadata = { title: "Kupa" };

export default async function CupPage() {
  const cup = await loadCup();
  return (
    <div className="mx-auto max-w-6xl space-y-4 text-brand-silver">
      <header>
        <h1 className="font-display text-3xl font-extrabold italic">Kupa</h1>
        {cup && <p className="text-sm">Sezon {cup.season}</p>}
      </header>
      {cup ? (
        <div className="grid gap-4 lg:grid-cols-4">
          {cup.rounds.map(({ name, matches, kickoffAt }) => (
            <section key={name} className="flex min-w-0 flex-col">
              <h2 className="font-display text-lg font-bold">{name}</h2>
              {kickoffAt && <time dateTime={kickoffAt} className="text-xs">{formatKickoffTr(kickoffAt)}</time>}
              <ul className="mt-2 flex flex-1 flex-col justify-around gap-2">
                {matches.map((match, index) => (
                  <li key={index} className="flex min-h-24 flex-col justify-center gap-1 rounded-xl border border-brand-green/60 bg-brand-deep/40 p-2">
                    {match ? (
                      <>
                        {(["home", "away"] as const).map((side) => {
                          const club = cup.clubs.get(side === "home" ? match.homeClubId : match.awayClubId);
                          return (
                            <div key={side} className={`flex items-center gap-2 ${cupLoser(match.result) === side ? "opacity-60" : ""} ${club?.isUser ? "font-bold text-brand-lime" : ""}`}>
                              {club && <ClubCrest crest={club.crest} name={club.name} size={24} />}
                              <span className="min-w-0 wrap-break-word">{club?.name ?? "Bilinmeyen kulüp"}</span>
                            </div>
                          );
                        })}
                        <p className="text-center text-xs font-bold tabular-nums">{formatCupScore(match.result)}</p>
                      </>
                    ) : <span className="sr-only">Eşleşme henüz belli değil</span>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : <p>Bu sezon için kupa eşleşmesi yok.</p>}
    </div>
  );
}

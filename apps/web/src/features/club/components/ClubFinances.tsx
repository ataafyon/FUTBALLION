import Link from "next/link";

const labels = {
  ticket: "Bilet",
  tv: "TV payı",
  shop: "Taraftar mağazası",
  wages: "Maaş",
  maintenance: "Tesis bakımı",
  friendly_ticket: "Dostluk maçı bileti",
  cup_ticket: "Kupa maçı bileti",
};

export type MatchLedgerRow = {
  id: string;
  fixture_id: string;
  kind: keyof typeof labels;
  amount: number;
  season: number;
  round: number;
  kickoff_at: string;
};

const amountFormat = new Intl.NumberFormat("tr-TR");
const dateFormat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeZone: "Europe/Istanbul" });

export function ClubFinances({ budget, entries }: { budget: number; entries: MatchLedgerRow[] | null }) {
  return (
    <section aria-labelledby="club-finances" className="rounded-2xl bg-brand-deep p-4 text-brand-silver">
      <h2 id="club-finances" className="font-display text-xl font-extrabold">Finans</h2>
      <p className="my-3">Güncel bütçe <strong className="text-brand-lime">{amountFormat.format(budget)} AS</strong></p>
      {entries === null ? <p>Maç kayıtları yüklenemedi.</p> : entries.length === 0 ? <p>Henüz maç kaydı yok.</p> : (
        <table className="w-full text-left text-sm">
          <thead><tr><th scope="col">Tür</th><th scope="col" className="text-right">Tutar</th><th scope="col" className="pl-4">Maç</th></tr></thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-t border-brand-green">
                <td className="py-2">{labels[entry.kind]}</td>
                <td className="whitespace-nowrap text-right tabular-nums">{amountFormat.format(entry.amount)} AS</td>
                <td className="pl-4">
                  <Link href={`/mac/${encodeURIComponent(entry.fixture_id)}/canli`} className="hover:text-brand-lime">
                    {entry.round === 0 ? "Dostluk maçı" : entry.kind === "cup_ticket" ? `${entry.season}. Sezon · Kupa` : `${entry.season}. Sezon · ${entry.round}. Hafta`}
                    {" · "}{dateFormat.format(new Date(entry.kickoff_at))}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

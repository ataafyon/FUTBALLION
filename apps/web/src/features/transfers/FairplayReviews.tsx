import { FairplayDecision } from "./FairplayDecision";
import { loadFairplayReviews } from "./lib/fairplay-review";
import { fairplayReason } from "./lib/fairplay-reasons";

export async function FairplayReviews() {
  const reviews = await loadFairplayReviews();
  if (!reviews) return null;

  return (
    <section className="space-y-3 rounded bg-brand-deep p-4 text-brand-silver">
      <h2 className="font-display text-xl">Adil oyun incelemeleri</h2>
      <p>Fiyat incelemesi onaylanınca satış tekrar değerlendirilir. Geri alındığında ilan kapatılır. Diğer işaretlerde karar yalnızca incelemeyi kapatır.</p>
      {reviews.error && <p role="alert">{reviews.error}</p>}
      {!reviews.error && !reviews.flags.length && <p>İncelenecek kayıt yok.</p>}
      <ul className="space-y-2">
        {reviews.flags.map((flag) => (
          <li key={flag.id} className="space-y-2 rounded bg-brand-charcoal p-3">
            <p>{fairplayReason(flag.kind)}</p>
            <p className="break-all">{flag.first_label} / {flag.second_label}</p>
            {flag.price !== null && flag.market_value !== null && (
              <p>Teklif {flag.price.toLocaleString("tr-TR")} AS · Piyasa değeri {flag.market_value.toLocaleString("tr-TR")} AS</p>
            )}
            {flag.approved === null ? <FairplayDecision id={flag.id} /> : (
              <p>{flag.approved ? "Onaylandı" : "Geri alındı"}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

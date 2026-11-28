import Link from "next/link";

export default function ClubPage() {
  return (
    <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-12 text-center">
      <h1 className="font-display text-3xl font-extrabold italic text-white">Kulüp</h1>
      <p className="mt-3 text-brand-silver">Henüz bir kulübün yok. Adını, renklerini ve 25 oyuncunu seçerek başla.</p>
      <Link
        href="/kulup-kur"
        className="mt-6 inline-block -skew-x-6 rounded-lg bg-brand-lime px-8 py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal shadow-[0_0_24px_-6px_var(--color-brand-lime)]"
      >
        Kulübünü kur
      </Link>
    </section>
  );
}

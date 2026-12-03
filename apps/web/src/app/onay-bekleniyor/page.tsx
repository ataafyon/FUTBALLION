import Link from "next/link";

export const metadata = { title: "Onay bekleniyor" };

export default function ApprovalPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-brand-charcoal p-4 text-brand-silver">
      <section className="w-full max-w-md rounded-2xl bg-brand-deep p-6">
        <h1 className="font-display text-3xl font-extrabold">Onay bekleniyor</h1>
        <p className="mt-3">Üyelik başvurun alındı. Yönetici onayladığında giriş yapabilirsin.</p>
        <Link href="/giris" className="mt-5 inline-block rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal">
          Giriş yap
        </Link>
      </section>
    </main>
  );
}

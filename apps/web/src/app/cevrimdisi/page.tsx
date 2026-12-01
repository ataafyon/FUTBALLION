import type { Metadata } from "next";
import Image from "next/image";
import "@/features/layout/stadium-theme.css";
import { RetryButton } from "@/features/pwa/RetryButton";

// GEL-12 (#315): servis çalışanı ağ yokken bu sayfayı gösterir (önbellekte saklanır).
export const metadata: Metadata = { title: "Bağlantı yok · FUTBALLION" };

export default function OfflinePage() {
  return (
    <main className="oyun-sahne flex flex-1 items-center justify-center px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <section role="alert" className="w-full max-w-md rounded-2xl border border-brand-green bg-brand-deep px-6 py-10 text-center text-brand-silver">
        <Image src="/brand/arma.webp" alt="FUTBALLION" width={268} height={283} className="mx-auto mb-4 h-12 w-auto" />
        <h1 className="font-display text-3xl font-extrabold italic uppercase tracking-wide">Bağlantı yok</h1>
        <p className="mt-3">İnternete bağlanınca oyun kaldığı yerden devam eder.</p>
        <p className="mt-2 text-sm">
          Daha önce açtığın fikstür ve kadro sayfaları çevrimdışı da okunabilir. Taktik kaydetmek, transfer ve maç gibi
          işlemler için bağlantı gerekir; bunlar adil oyun için sunucuda doğrulanır.
        </p>
        <RetryButton />
      </section>
    </main>
  );
}

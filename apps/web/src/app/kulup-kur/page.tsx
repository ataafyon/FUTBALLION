import Image from "next/image";
import Link from "next/link";
import "@/features/layout/stadium-theme.css";
import { TeamBuilder } from "@/features/team-builder/TeamBuilder";

export const metadata = { title: "Kulübünü kur" };

export default function ClubSetupPage() {
  return (
    <main className="oyun-sahne flex flex-1 flex-col px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8 text-brand-silver">
      <header className="mx-auto mb-8 w-full max-w-4xl">
        <Link href="/" className="inline-flex flex-col" aria-label="FUTBALLION ana sayfa">
          <span className="flex items-center gap-2">
            <Image src="/brand/arma.webp" alt="" width={268} height={283} priority className="h-12 w-auto drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]" />
            <span className="font-display text-3xl font-extrabold italic tracking-tight text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.7)]">
              FUTB<span className="text-brand-lime">A</span>LLION
            </span>
          </span>
          <span aria-hidden className="mt-1 ml-14 h-px bg-gradient-to-r from-transparent via-brand-lime to-transparent" />
        </Link>
        <h1 className="mt-4 font-display text-4xl font-extrabold italic text-white sm:text-5xl">Kulübünü kur</h1>
        <p className="mt-1 italic text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">Adını ve renklerini seç, 25 oyuncunu oluştur. Herkes eşit başlar.</p>
      </header>
      <TeamBuilder />
    </main>
  );
}

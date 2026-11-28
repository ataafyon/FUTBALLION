import Link from "next/link";
import { TeamBuilder } from "@/features/team-builder/TeamBuilder";

export default function ClubSetupPage() {
  return (
    <main className="flex flex-1 flex-col bg-[radial-gradient(ellipse_at_top,var(--color-brand-deep),var(--color-brand-charcoal)_60%)] px-4 py-8 text-brand-silver">
      <header className="mx-auto mb-8 w-full max-w-4xl">
        <Link href="/" className="font-display text-2xl font-extrabold italic tracking-tight text-white">
          FUTB<span className="text-brand-lime">A</span>LLION
        </Link>
        <h1 className="mt-4 font-display text-3xl font-extrabold italic text-white sm:text-4xl">Kulübünü kur</h1>
        <p className="mt-1 text-brand-silver/80">Adını ve renklerini seç, 25 oyuncunu oluştur. Herkes eşit başlar.</p>
      </header>
      <TeamBuilder />
    </main>
  );
}

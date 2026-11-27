import Link from "next/link";
import { DemoMatch } from "@/features/demo-match/DemoMatch";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 bg-[radial-gradient(ellipse_at_top,var(--color-brand-deep),var(--color-brand-charcoal)_70%)] px-4 py-16">
      <div className="text-center">
        <h1 className="font-display text-5xl font-extrabold italic tracking-tight text-white sm:text-6xl">
          FUTB<span className="text-brand-lime">A</span>LLION
        </h1>
        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.4em] text-brand-silver">
          Football Management
        </p>
        <p className="mt-5 inline-block -skew-x-12 border border-brand-lime/60 px-5 py-1.5 font-display text-sm font-bold uppercase italic tracking-[0.2em] text-brand-lime shadow-[0_0_20px_-6px_var(--color-brand-lime)]">
          Eşit başla. Efsane bitir.
        </p>
      </div>
      <Link
        href="/kulup"
        className="rounded-lg border border-brand-green bg-brand-deep px-6 py-3 font-display font-bold italic text-brand-lime hover:underline"
      >
        Oyuna gir
      </Link>
      <DemoMatch />
    </main>
  );
}

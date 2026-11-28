import Image from "next/image";
import Link from "next/link";
import "@/features/layout/stadium-theme.css";

export const metadata = {
  title: "Sayfa bulunamadı · FUTBALLION",
};

/** Topun taç çizgisini geçip auta çıktığı küçük çizim (sadece marka renkleri). */
function OutOfBoundsIllustration() {
  return (
    <svg
      viewBox="0 -10 200 130"
      className="h-auto w-56 max-w-full sm:w-64"
      role="img"
      aria-label="Köşe bayrağının yanından auta çıkan top"
    >
      {/* Saha */}
      <rect x="0" y="20" width="120" height="100" rx="6" className="fill-brand-green/40" />
      {/* Taç çizgisi ve köşe yayı */}
      <line x1="120" y1="20" x2="120" y2="120" strokeWidth="3" className="stroke-brand-silver" />
      <line x1="0" y1="20" x2="120" y2="20" strokeWidth="3" className="stroke-brand-silver" />
      <path d="M 104 20 A 16 16 0 0 0 120 36" fill="none" strokeWidth="2" className="stroke-brand-silver" />
      {/* Köşe bayrağı */}
      <line x1="120" y1="20" x2="120" y2="-2" strokeWidth="2" className="stroke-brand-silver" />
      <path d="M 120 -2 L 136 4 L 120 10 Z" className="fill-brand-lime" />
      {/* Hız çizgileri */}
      <g strokeWidth="3" strokeLinecap="round" className="stroke-brand-green">
        <line x1="96" y1="62" x2="128" y2="62" />
        <line x1="104" y1="74" x2="132" y2="74" />
        <line x1="100" y1="86" x2="126" y2="86" />
      </g>
      {/* Top */}
      <g transform="translate(166 74)">
        <circle r="20" strokeWidth="2.5" className="fill-brand-charcoal stroke-brand-silver" />
        <path d="M 0 -7 L 6.7 -2.2 L 4.1 5.7 L -4.1 5.7 L -6.7 -2.2 Z" className="fill-brand-silver" />
        <g strokeWidth="2" className="stroke-brand-silver">
          <line x1="0" y1="-7" x2="0" y2="-20" />
          <line x1="6.7" y1="-2.2" x2="19" y2="-6.2" />
          <line x1="4.1" y1="5.7" x2="11.8" y2="16.2" />
          <line x1="-4.1" y1="5.7" x2="-11.8" y2="16.2" />
          <line x1="-6.7" y1="-2.2" x2="-19" y2="-6.2" />
        </g>
      </g>
    </svg>
  );
}

export default function NotFound() {
  return (
    <main className="oyun-sahne flex flex-1 items-center justify-center px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <section className="w-full max-w-md rounded-2xl border border-brand-green bg-brand-deep px-6 py-10 text-center">
        <Image src="/brand/arma.webp" alt="FUTBALLION" width={268} height={283} className="mx-auto mb-4 h-12 w-auto" />
        <div className="flex justify-center">
          <OutOfBoundsIllustration />
        </div>
        <p className="mt-6 font-display text-sm font-bold uppercase tracking-[0.3em] text-brand-silver">404</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold italic uppercase tracking-wide text-brand-silver">
          Bu sayfa sahada yok
        </h1>
        <p className="mt-3 text-brand-silver">Top auta çıktı. Ana sayfadan oyuna dön.</p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-lime px-6 font-display font-bold uppercase tracking-wide text-brand-charcoal transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime"
        >
          Ana sayfaya dön
        </Link>
      </section>
    </main>
  );
}
